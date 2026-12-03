use crate::{AppState, auth::User};
use axum::{
    extract::{
        Query, State, WebSocketUpgrade,
        ws::{Message, WebSocket},
    },
    http::{HeaderMap, StatusCode, header},
    response::{IntoResponse, Response},
};
use futures_util::{SinkExt, StreamExt};
use serde::Deserialize;
use serde_json::{Value, json};
use sqlx::{PgPool, postgres::PgListener};
use std::time::Duration;

#[derive(Deserialize)]
pub struct WsQuery {
    pub after: Option<i64>,
}

pub async fn listener(s: AppState) {
    loop {
        match listen_once(&s).await {
            Ok(()) => tracing::warn!("realtime listener stopped; reconnecting"),
            Err(error) => tracing::warn!(error=%error, "realtime listener failed; reconnecting"),
        }
        tokio::time::sleep(Duration::from_secs(5)).await;
    }
}

async fn listen_once(s: &AppState) -> anyhow::Result<()> {
    let mut listener = PgListener::connect_with(&s.db).await?;
    listener.listen("edubchain_events").await?;
    listener.listen("edubchain_notifications").await?;
    loop {
        let notification = listener.recv().await?;
        let payload: Value = serde_json::from_str(notification.payload())?;
        let event = if notification.channel() == "edubchain_notifications" {
            json!({"type":"notification","notification":payload})
        } else {
            payload
        };
        let _ = s.realtime.send(event);
    }
}

pub async fn ws(
    State(s): State<AppState>,
    user: User,
    Query(q): Query<WsQuery>,
    headers: HeaderMap,
    upgrade: WebSocketUpgrade,
) -> Response {
    if let Some(origin) = headers.get(header::ORIGIN) {
        if origin.to_str().ok() != Some(s.config.origin.as_str()) {
            return (StatusCode::FORBIDDEN, "origin not allowed").into_response();
        }
    }
    let receiver = s.realtime.subscribe();
    let db = s.db.clone();
    upgrade.on_upgrade(move |socket| handle(socket, user, receiver, q.after, db))
}

async fn handle(
    socket: WebSocket,
    user: User,
    mut receiver: tokio::sync::broadcast::Receiver<Value>,
    after: Option<i64>,
    db: PgPool,
) {
    let (mut sender, mut input) = socket.split();
    if user.role == "admin" || user.role == "instructor" {
        if let Some(after) = after {
            if let Ok(rows) = sqlx::query_scalar::<_, Value>(
                "SELECT row_to_json(t) FROM (
                   SELECT id,event_name,block_number,tx_hash,payload,created_at
                   FROM chain_events WHERE id>$1 ORDER BY id LIMIT 100
                 ) t",
            )
            .bind(after.max(0))
            .fetch_all(&db)
            .await
            {
                for row in rows {
                    if send_json(&mut sender, json!({"type":"chain_event","event":row}))
                        .await
                        .is_err()
                    {
                        return;
                    }
                }
            }
        }
    }
    let mut heartbeat = tokio::time::interval(Duration::from_secs(25));
    loop {
        tokio::select! {
            message = input.next() => {
                match message {
                    Some(Ok(Message::Close(_))) | None => break,
                    Some(Ok(Message::Ping(bytes))) => {
                        if sender.send(Message::Pong(bytes)).await.is_err() { break; }
                    }
                    Some(Err(_)) => break,
                    _ => {}
                }
            }
            event = receiver.recv() => {
                let Ok(event) = event else { break };
                let allowed = match event["type"].as_str() {
                    Some("notification") => event["notification"]["user_id"].as_str()
                        .is_some_and(|id| id == user.id.to_string()),
                    Some("chain_event") => user.role == "admin" || user.role == "instructor",
                    _ => false,
                };
                if allowed && send_json(&mut sender, event).await.is_err() {
                    break;
                }
            }
            _ = heartbeat.tick() => {
                if sender.send(Message::Ping(Vec::new().into())).await.is_err() { break; }
            }
        }
    }
}

async fn send_json(
    sender: &mut futures_util::stream::SplitSink<WebSocket, Message>,
    value: Value,
) -> Result<(), ()> {
    sender
        .send(Message::Text(value.to_string().into()))
        .await
        .map_err(|_| ())
}
