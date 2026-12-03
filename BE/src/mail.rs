use async_trait::async_trait;
use lettre::message::Mailbox;
use lettre::transport::smtp::authentication::Credentials;
use lettre::{AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor};
use serde::Serialize;
use sqlx::PgPool;
use std::time::Duration;
use uuid::Uuid;

#[derive(Clone, Debug)]
pub struct SmtpSettings {
    pub host: String,
    pub port: u16,
    pub username: Option<String>,
    pub password: Option<String>,
    pub from: String,
    pub tls: bool,
}

#[async_trait]
pub trait Mailer: Send + Sync {
    async fn send(&self, to: &str, subject: &str, html: &str, text: &str) -> anyhow::Result<()>;
    fn configured(&self) -> bool;
}

pub struct SmtpMailer {
    transport: AsyncSmtpTransport<Tokio1Executor>,
    from: Mailbox,
}

impl SmtpMailer {
    pub fn new(settings: &SmtpSettings) -> anyhow::Result<Self> {
        let mut builder = AsyncSmtpTransport::<Tokio1Executor>::builder_dangerous(&settings.host)
            .port(settings.port)
            .timeout(Some(Duration::from_secs(15)));
        if let (Some(username), Some(password)) = (&settings.username, &settings.password) {
            builder = builder.credentials(Credentials::new(username.clone(), password.clone()));
        }
        let builder = if settings.tls {
            builder.tls(lettre::transport::smtp::client::Tls::Required(
                lettre::transport::smtp::client::TlsParameters::new(settings.host.clone())?,
            ))
        } else {
            builder.tls(lettre::transport::smtp::client::Tls::None)
        };
        let from = settings
            .from
            .parse::<Mailbox>()
            .map_err(|_| anyhow::anyhow!("SMTP_FROM is not a valid mailbox"))?;
        Ok(Self {
            transport: builder.build(),
            from,
        })
    }
}

#[async_trait]
impl Mailer for SmtpMailer {
    async fn send(&self, to: &str, subject: &str, html: &str, text: &str) -> anyhow::Result<()> {
        let message = Message::builder()
            .from(self.from.clone())
            .to(to
                .parse::<Mailbox>()
                .map_err(|_| anyhow::anyhow!("recipient is not a valid mailbox"))?)
            .subject(subject)
            .multipart(lettre::message::MultiPart::alternative_plain_html(
                text.to_owned(),
                html.to_owned(),
            ))?;
        self.transport.send(message).await?;
        Ok(())
    }

    fn configured(&self) -> bool {
        true
    }
}

#[derive(Default, Serialize, Clone)]
pub struct RecordedEmail {
    pub to: String,
    pub subject: String,
    pub html: String,
    pub text: String,
}

#[derive(Default)]
pub struct MemoryMailer {
    messages: std::sync::Mutex<Vec<RecordedEmail>>,
}

#[async_trait]
impl Mailer for MemoryMailer {
    async fn send(&self, to: &str, subject: &str, html: &str, text: &str) -> anyhow::Result<()> {
        self.messages.lock().unwrap().push(RecordedEmail {
            to: to.to_owned(),
            subject: subject.to_owned(),
            html: html.to_owned(),
            text: text.to_owned(),
        });
        Ok(())
    }

    fn configured(&self) -> bool {
        false
    }
}

pub fn escape_html(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

pub fn layout(title: &str, intro: &str, body: &str, cta: Option<(&str, &str)>) -> String {
    let button = cta
        .map(|(label, href)| {
            format!(
                r#"<p style="margin:28px 0"><a href="{href}" style="background:#6C4CF1;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:700">{label}</a></p>"#,
                href = escape_html(href),
                label = escape_html(label)
            )
        })
        .unwrap_or_default();
    format!(
        r#"<!doctype html><html lang="vi"><body style="margin:0;background:#f6f5ff;font-family:Arial,Helvetica,sans-serif;color:#172033">
<div style="max-width:620px;margin:32px auto;background:#fff;border-radius:18px;overflow:hidden;border:1px solid #e8e4ff">
<div style="background:linear-gradient(135deg,#6C4CF1,#4b2fd6);padding:22px 28px;color:#fff">
<div style="font-size:13px;letter-spacing:.14em;opacity:.8">EDU-BCHAIN</div>
<div style="font-size:22px;font-weight:800;margin-top:6px">Học thật. Giá trị thật.</div></div>
<div style="padding:30px 28px">
<h1 style="font-size:22px;margin:0 0 12px">{title}</h1>
<p style="line-height:1.7;color:#4b5568">{intro}</p>
{body}
{button}
<p style="margin-top:28px;font-size:12px;color:#8b93a7;line-height:1.6">Email được gửi tự động từ nền tảng Edu-Bchain. Không trả lời trực tiếp email này. Nếu bạn không thực hiện thao tác, hãy bỏ qua email.</p>
</div></div></body></html>"#,
        title = escape_html(title),
        intro = escape_html(intro),
        body = body,
    )
}

pub async fn enqueue(
    db: &PgPool,
    to: &str,
    subject: &str,
    html: &str,
    text: &str,
) -> anyhow::Result<Uuid> {
    let id = Uuid::new_v4();
    sqlx::query("INSERT INTO email_outbox(id,to_email,subject,html,text) VALUES($1,$2,$3,$4,$5)")
        .bind(id)
        .bind(to)
        .bind(subject)
        .bind(html)
        .bind(text)
        .execute(db)
        .await?;
    Ok(id)
}

#[derive(sqlx::FromRow)]
struct QueuedEmail {
    id: Uuid,
    to_email: String,
    subject: String,
    html: String,
    text: String,
    attempts: i32,
}

pub async fn worker(db: PgPool, mailer: std::sync::Arc<dyn Mailer>) {
    if !mailer.configured() {
        tracing::warn!("SMTP is not configured; email outbox will stay queued");
        return;
    }
    loop {
        let rows = sqlx::query_as::<_, QueuedEmail>(
            "SELECT id,to_email,subject,html,text,attempts FROM email_outbox
             WHERE status='queued' AND available_at<=now()
             ORDER BY created_at ASC LIMIT 10",
        )
        .fetch_all(&db)
        .await
        .unwrap_or_default();
        if rows.is_empty() {
            tokio::time::sleep(Duration::from_secs(8)).await;
            continue;
        }
        for row in rows {
            match mailer
                .send(&row.to_email, &row.subject, &row.html, &row.text)
                .await
            {
                Ok(()) => {
                    let _ = sqlx::query(
                        "UPDATE email_outbox SET status='sent',attempts=attempts+1,sent_at=now() WHERE id=$1",
                    )
                    .bind(row.id)
                    .execute(&db)
                    .await;
                }
                Err(error) => {
                    let attempts = row.attempts + 1;
                    let delay = (attempts.min(6) * 30) as i64;
                    let _ = sqlx::query(
                        "UPDATE email_outbox SET attempts=$2,last_error=$3,
                         status=CASE WHEN $2>=6 THEN 'failed' ELSE 'queued' END,
                         available_at=now()+make_interval(secs=>$4) WHERE id=$1",
                    )
                    .bind(row.id)
                    .bind(attempts)
                    .bind(error.to_string())
                    .bind(delay)
                    .execute(&db)
                    .await;
                    tracing::warn!(error=%error, "email delivery failed");
                }
            }
        }
    }
}
