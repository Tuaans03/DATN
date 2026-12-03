use axum::{
    Router,
    body::{Body, to_bytes},
    http::{Request, StatusCode},
};
use edu_bchain_api::{AppState, Config, app, auth};
use serde_json::{Value, json};
use sqlx::PgPool;
use tower::ServiceExt;
use uuid::Uuid;
fn config() -> Config {
    Config {
        origin: "http://localhost:3000".into(),
        secure_cookie: false,
        rpc_url: String::new(),
        contract: String::new(),
        trusted_contracts: vec![],
        private_key: String::new(),
        confirmations: 2,
        token: String::new(),
        treasury: String::new(),
        app_base_url: "http://localhost:3000".into(),
        app_env: "test".into(),
        encryption_key: [7u8; 32],
        s3: None,
        smtp: None,
    }
}
async fn call(
    app: &Router,
    method: &str,
    path: &str,
    cookie: Option<&str>,
    body: Value,
) -> (StatusCode, Value, Option<String>) {
    let mut r = Request::builder()
        .method(method)
        .uri(path)
        .header("content-type", "application/json");
    if let Some(c) = cookie {
        r = r.header("cookie", c);
    }
    let response = app
        .clone()
        .oneshot(
            r.body(if method == "GET" {
                Body::empty()
            } else {
                Body::from(body.to_string())
            })
            .unwrap(),
        )
        .await
        .unwrap();
    let status = response.status();
    let cookie = response
        .headers()
        .get("set-cookie")
        .map(|h| h.to_str().unwrap().split(';').next().unwrap().to_owned());
    let bytes = to_bytes(response.into_body(), 1_000_000).await.unwrap();
    let parsed = serde_json::from_slice(&bytes)
        .unwrap_or_else(|_| json!({"raw":String::from_utf8_lossy(&bytes)}));
    (status, parsed, cookie)
}
async fn actor(db: &PgPool, email: &str, role: &str) -> String {
    let id = Uuid::new_v4();
    let token = Uuid::new_v4().to_string();
    sqlx::query("INSERT INTO users(id,email,name,role,password_hash) VALUES($1,$2,'Test actor',$3,'unused')").bind(id).bind(email).bind(role).execute(db).await.unwrap();
    sqlx::query(
        "INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",
    )
    .bind(auth::token_hash(&token))
    .bind(id)
    .execute(db)
    .await
    .unwrap();
    format!("edu_session={token}")
}
#[sqlx::test(migrations = "./migrations")]
async fn auth_and_csrf(pool: PgPool) {
    let app = app(AppState::new(pool.clone(), config()));
    let (status, user, cookie) = call(
        &app,
        "POST",
        "/api/auth/register",
        None,
        json!({"email":"student@example.com","name":"Người học","password":"TestPass@2026"}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{user}");
    assert_eq!(user["role"], "student");
    assert!(user.get("password_hash").is_none());
    let cookie = cookie.unwrap();
    assert_eq!(
        call(&app, "GET", "/api/auth/me", Some(&cookie), json!({}))
            .await
            .0,
        StatusCode::OK
    );
    assert_eq!(
        call(&app, "GET", "/api/admin/users", Some(&cookie), json!({}))
            .await
            .0,
        StatusCode::FORBIDDEN
    );
    let (status, _, _) = call(
        &app,
        "POST",
        "/api/auth/login",
        None,
        json!({"email":"student@example.com","password":"bad password"}),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    let request = Request::builder()
        .method("POST")
        .uri("/api/auth/logout")
        .header("origin", "https://attacker.example")
        .header("cookie", &cookie)
        .body(Body::empty())
        .unwrap();
    assert_eq!(
        app.clone().oneshot(request).await.unwrap().status(),
        StatusCode::FORBIDDEN
    );
    call(&app, "POST", "/api/auth/logout", Some(&cookie), json!({})).await;
    assert_eq!(
        call(&app, "GET", "/api/auth/me", Some(&cookie), json!({}))
            .await
            .0,
        StatusCode::UNAUTHORIZED
    );
    let (_, _, cookie) = call(
        &app,
        "POST",
        "/api/auth/login",
        None,
        json!({"email":"student@example.com","password":"TestPass@2026"}),
    )
    .await;
    assert!(cookie.is_some());
}
#[sqlx::test(migrations = "./migrations")]
async fn learning_flow_and_isolation(pool: PgPool) {
    let teacher = actor(&pool, "teacher@example.com", "instructor").await;
    let other = actor(&pool, "other@example.com", "instructor").await;
    let admin = actor(&pool, "admin@example.com", "admin").await;
    let student = actor(&pool, "student@example.com", "student").await;
    let app = app(AppState::new(pool.clone(), config()));
    let c = json!({"title":"Blockchain thực hành","description":"Khóa học kiểm thử luồng học tập thực tế.","category":"Blockchain","level":"Cơ bản","pass_score":70});
    assert_eq!(
        call(&app, "POST", "/api/courses", Some(&student), c.clone())
            .await
            .0,
        StatusCode::FORBIDDEN
    );
    let (status, course, _) = call(&app, "POST", "/api/courses", Some(&teacher), c.clone()).await;
    assert_eq!(status, StatusCode::OK, "{course}");
    let id = course["id"].as_str().unwrap();
    assert_eq!(
        call(
            &app,
            "PUT",
            &format!("/api/courses/{id}"),
            Some(&other),
            c.clone()
        )
        .await
        .0,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        call(
            &app,
            "POST",
            &format!("/api/courses/{id}/publish"),
            Some(&teacher),
            json!({"published":true})
        )
        .await
        .0,
        StatusCode::BAD_REQUEST
    );
    let (status,l,_)=call(&app,"POST",&format!("/api/courses/{id}/lessons"),Some(&teacher),json!({"title":"Bài đầu tiên","content":"Nội dung cho bài kiểm thử đầu tiên.","position":1})).await;
    assert_eq!(status, StatusCode::OK, "{l}");
    let lid = l["id"].as_str().unwrap();
    let (_,q,_)=call(&app,"POST",&format!("/api/courses/{id}/questions"),Some(&teacher),json!({"prompt":"Đâu là chain ID của Sepolia?","options":["1","11155111"],"correct_index":1})).await;
    let qid = q["id"].as_str().unwrap();
    assert_eq!(
        call(
            &app,
            "GET",
            &format!("/api/lessons/{lid}"),
            Some(&student),
            json!({})
        )
        .await
        .0,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        call(
            &app,
            "POST",
            &format!("/api/courses/{id}/publish"),
            Some(&teacher),
            json!({"published":true})
        )
        .await
        .0,
        StatusCode::OK
    );
    assert_eq!(
        call(
            &app,
            "POST",
            &format!("/api/admin/courses/{id}/review"),
            Some(&admin),
            json!({"approve":true})
        )
        .await
        .0,
        StatusCode::OK
    );
    assert_eq!(
        call(
            &app,
            "POST",
            &format!("/api/courses/{id}/enroll"),
            Some(&student),
            json!({})
        )
        .await
        .0,
        StatusCode::OK
    );
    let (status, review, _) = call(
        &app,
        "POST",
        &format!("/api/courses/{id}/reviews"),
        Some(&student),
        json!({"rating":5,"comment":"Khóa học rất rõ ràng và có ví dụ thực tế."}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{review}");
    assert_eq!(review["rating"], 5);
    let (status, reviews, _) = call(
        &app,
        "GET",
        &format!("/api/courses/{id}/reviews?page=1&limit=10"),
        None,
        json!({}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{reviews}");
    assert_eq!(reviews["total"], 1);
    assert_eq!(reviews["average"], 5.0);
    assert_eq!(reviews["items"][0]["reviewer_name"], "Test actor");
    let (status, updated, _) = call(
        &app,
        "POST",
        &format!("/api/courses/{id}/reviews"),
        Some(&student),
        json!({"rating":4,"comment":"Nội dung tốt, phần quiz có thể khó hơn."}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{updated}");
    assert_eq!(updated["rating"], 4);
    let (_, reviews, _) = call(
        &app,
        "GET",
        &format!("/api/courses/{id}/reviews"),
        None,
        json!({}),
    )
    .await;
    assert_eq!(reviews["total"], 1);
    assert_eq!(reviews["average"], 4.0);
    let (_, courses, _) = call(&app, "GET", "/api/courses", None, json!({})).await;
    let listed = courses
        .as_array()
        .unwrap()
        .iter()
        .find(|course| course["id"] == id)
        .unwrap();
    assert_eq!(listed["rating_average"], 4.0);
    assert_eq!(listed["rating_count"], 1);
    assert_eq!(
        call(
            &app,
            "DELETE",
            &format!("/api/courses/{id}/reviews"),
            Some(&student),
            json!({})
        )
        .await
        .0,
        StatusCode::OK
    );
    let (_, reviews, _) = call(
        &app,
        "GET",
        &format!("/api/courses/{id}/reviews"),
        None,
        json!({}),
    )
    .await;
    assert_eq!(reviews["total"], 0);
    assert_eq!(
        call(
            &app,
            "POST",
            &format!("/api/courses/{id}/wishlist"),
            Some(&student),
            json!({})
        )
        .await
        .0,
        StatusCode::OK
    );
    let (_, wishlist, _) = call(&app, "GET", "/api/my/wishlist", Some(&student), json!({})).await;
    assert_eq!(wishlist.as_array().unwrap().len(), 1);
    assert_eq!(wishlist[0]["id"], id);
    assert_eq!(
        call(
            &app,
            "DELETE",
            &format!("/api/courses/{id}/wishlist"),
            Some(&student),
            json!({})
        )
        .await
        .0,
        StatusCode::OK
    );
    let (_, wishlist, _) = call(&app, "GET", "/api/my/wishlist", Some(&student), json!({})).await;
    assert_eq!(wishlist.as_array().unwrap().len(), 0);
    assert_eq!(
        call(
            &app,
            "GET",
            &format!("/api/courses/{id}/quiz"),
            Some(&student),
            json!({})
        )
        .await
        .0,
        StatusCode::BAD_REQUEST
    );
    assert_eq!(
        call(
            &app,
            "POST",
            &format!("/api/lessons/{lid}/complete"),
            Some(&student),
            json!({})
        )
        .await
        .0,
        StatusCode::OK
    );
    let (status, quiz, _) = call(
        &app,
        "GET",
        &format!("/api/courses/{id}/quiz"),
        Some(&student),
        json!({}),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert!(quiz["questions"][0].get("correct_index").is_none());
    assert_eq!(
        call(
            &app,
            "GET",
            &format!("/api/courses/{id}/questions"),
            Some(&student),
            json!({})
        )
        .await
        .0,
        StatusCode::FORBIDDEN
    );
    let answers = json!({"answers":{qid:1}});
    let (status, result, _) = call(
        &app,
        "POST",
        &format!("/api/courses/{id}/quiz"),
        Some(&student),
        answers.clone(),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{result}");
    assert_eq!(result["score"], 100);
    assert_eq!(result["passed"], true);
    let (status, review, _) = call(
        &app,
        "GET",
        &format!("/api/courses/{id}/quiz/review"),
        Some(&student),
        json!({}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{review}");
    assert_eq!(review["questions"][0]["correct_index"], 1);
    assert_eq!(review["questions"][0]["selected"], 1);
    assert_eq!(review["score"], 100);
    for _ in 0..4 {
        assert_eq!(
            call(
                &app,
                "POST",
                &format!("/api/courses/{id}/quiz"),
                Some(&student),
                answers.clone()
            )
            .await
            .0,
            StatusCode::OK
        );
    }
    assert_eq!(
        call(
            &app,
            "POST",
            &format!("/api/courses/{id}/quiz"),
            Some(&student),
            answers
        )
        .await
        .0,
        StatusCode::BAD_REQUEST
    );
    call(
        &app,
        "POST",
        &format!("/api/courses/{id}/publish"),
        Some(&teacher),
        json!({"published":false}),
    )
    .await;
    assert_eq!(
        call(
            &app,
            "PUT",
            &format!("/api/courses/{id}"),
            Some(&teacher),
            c
        )
        .await
        .0,
        StatusCode::BAD_REQUEST
    );
    assert_eq!(
        call(
            &app,
            "POST",
            &format!("/api/courses/{id}/certificate"),
            Some(&student),
            json!({})
        )
        .await
        .0,
        StatusCode::SERVICE_UNAVAILABLE
    );
    let rows: i64 = sqlx::query_scalar("SELECT count(*) FROM certificates")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(rows, 0);
}

#[sqlx::test(migrations = "./migrations")]
async fn public_verification_rejects_tampering_and_registry_substitution(pool: PgPool) {
    use edu_bchain_api::certificates::{Certificate, canonical, digest, key};
    let uid = Uuid::new_v4();
    let cid = Uuid::new_v4();
    let cert_id = Uuid::new_v4();
    sqlx::query("INSERT INTO users(id,email,name,password_hash) VALUES($1,'proof@example.com','Private learner name','unused')").bind(uid).execute(&pool).await.unwrap();
    sqlx::query("INSERT INTO courses(id,instructor_id,title,description) VALUES($1,$2,'Proof course','Proof verification test')").bind(cid).bind(uid).execute(&pool).await.unwrap();
    sqlx::query("INSERT INTO certificates(id,user_id,course_id,course_title,score,issued_at,payload,digest,chain_key,chain_id,contract_address) VALUES($1,$2,$3,'Proof course',100,date_trunc('second',now()),'','',$4,11155111,'0x0000000000000000000000000000000000000001')").bind(cert_id).bind(uid).bind(cid).bind(key(cert_id)).execute(&pool).await.unwrap();
    let mut c = sqlx::query_as::<_, Certificate>("SELECT * FROM certificates WHERE id=$1")
        .bind(cert_id)
        .fetch_one(&pool)
        .await
        .unwrap();
    let payload = canonical(&c);
    let hash = digest(&payload);
    sqlx::query("UPDATE certificates SET payload=$2,digest=$3 WHERE id=$1")
        .bind(cert_id)
        .bind(payload)
        .bind(hash)
        .execute(&pool)
        .await
        .unwrap();
    let mut cfg = config();
    cfg.trusted_contracts = vec![c.contract_address.clone()];
    let app = app(AppState::new(pool.clone(), cfg));
    let (_, proof, _) = call(
        &app,
        "GET",
        &format!("/api/verify/{cert_id}"),
        None,
        json!({}),
    )
    .await;
    assert_eq!(proof["verification"], "unavailable");
    assert_eq!(proof["integrity"], true);
    assert_eq!(proof["trusted_registry"], true);
    assert!(!proof.to_string().contains("Private learner name"));
    assert!(!proof.to_string().contains("proof@example.com"));
    sqlx::query("UPDATE certificates SET score=99 WHERE id=$1")
        .bind(cert_id)
        .execute(&pool)
        .await
        .unwrap();
    assert_eq!(
        call(
            &app,
            "GET",
            &format!("/api/verify/{cert_id}"),
            None,
            json!({})
        )
        .await
        .1["verification"],
        "tampered"
    );
    c.contract_address = "0x0000000000000000000000000000000000000002".into();
    let payload = canonical(&c);
    let hash = digest(&payload);
    sqlx::query(
        "UPDATE certificates SET score=100,contract_address=$2,payload=$3,digest=$4 WHERE id=$1",
    )
    .bind(cert_id)
    .bind(c.contract_address)
    .bind(payload)
    .bind(hash)
    .execute(&pool)
    .await
    .unwrap();
    let (_, proof, _) = call(
        &app,
        "GET",
        &format!("/api/verify/{cert_id}"),
        None,
        json!({}),
    )
    .await;
    assert_eq!(proof["verification"], "untrusted_registry");
    assert_eq!(proof["integrity"], true);
    assert_eq!(proof["trusted_registry"], false);
}

#[sqlx::test(migrations = "./migrations")]
async fn profile_and_password_update(pool: PgPool) {
    let app = app(AppState::new(pool.clone(), config()));
    let (status, user, cookie) = call(
        &app,
        "POST",
        "/api/auth/register",
        None,
        json!({"email":"profile@example.com","name":"Người dùng cũ","password":"TestPass@2026"}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{user}");
    let cookie = cookie.unwrap();
    let (status, updated, _) = call(
        &app,
        "PUT",
        "/api/my/profile",
        Some(&cookie),
        json!({"name":"Tên đã đổi"}),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(updated["name"], "Tên đã đổi");
    let (status, _, _) = call(
        &app,
        "PUT",
        "/api/my/password",
        Some(&cookie),
        json!({"current_password":"sai mật khẩu","new_password":"NewPass@2026"}),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    let (status, _, new_cookie) = call(
        &app,
        "PUT",
        "/api/my/password",
        Some(&cookie),
        json!({"current_password":"TestPass@2026","new_password":"NewPass@2026"}),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert!(new_cookie.is_some());
    assert_eq!(
        call(&app, "GET", "/api/auth/me", Some(&cookie), json!({}))
            .await
            .0,
        StatusCode::UNAUTHORIZED
    );
    let (status, _, _) = call(
        &app,
        "POST",
        "/api/auth/login",
        None,
        json!({"email":"profile@example.com","password":"NewPass@2026"}),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
}

#[sqlx::test(migrations = "./migrations")]
async fn manager_lists_are_paginated_and_health_is_safe(pool: PgPool) {
    let admin = actor(&pool, "admin-pages@example.com", "admin").await;
    let admin_id: Uuid =
        sqlx::query_scalar("SELECT id FROM users WHERE email='admin-pages@example.com'")
            .fetch_one(&pool)
            .await
            .unwrap();
    sqlx::query("INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,'test.exported',$2)")
        .bind(admin_id)
        .bind(Uuid::new_v4())
        .execute(&pool)
        .await
        .unwrap();
    for index in 0..4 {
        actor(&pool, &format!("page-{index}@example.com"), "student").await;
    }
    let app = app(AppState::new(pool.clone(), config()));
    let (status, body, _) = call(
        &app,
        "GET",
        "/api/admin/users?page=1&limit=2",
        Some(&admin),
        json!({}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["items"].as_array().unwrap().len(), 2);
    assert!(body["total"].as_i64().unwrap() >= 5);
    assert_eq!(body["page"], 1);
    assert_eq!(body["limit"], 2);
    let (status, body, _) = call(
        &app,
        "GET",
        "/api/admin/audit?page=1&limit=1",
        Some(&admin),
        json!({}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert!(body["items"].is_array());
    let (status, body, _) = call(&app, "GET", "/api/manage/system", Some(&admin), json!({})).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["config"]["rpc_configured"], false);
    assert_eq!(body["chain"]["configured"], false);
    let (status, body, _) = call(&app, "GET", "/api/public/stats", None, json!({})).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert!(body["courses"].is_number());
    let (status, body, _) = call(
        &app,
        "GET",
        "/api/manage/analytics",
        Some(&admin),
        json!({}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert!(body["totals"]["courses"].is_number());
    assert!(body["pass_rate"].is_number());
    let (status, body, _) = call(
        &app,
        "GET",
        "/api/admin/audit/export",
        Some(&admin),
        json!({}),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let csv = body["raw"].as_str().unwrap();
    assert!(csv.contains("id,action"));
    assert!(csv.contains("test.exported"));
    let (status, body, _) = call(
        &app,
        "GET",
        "/api/manage/jobs?page=1&limit=10",
        Some(&admin),
        json!({}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["total"], 0);
}

#[sqlx::test(migrations = "./migrations")]
async fn paid_course_validates_token_configuration(pool: PgPool) {
    let teacher = actor(&pool, "paid-teacher@example.com", "instructor").await;
    let other = actor(&pool, "paid-other@example.com", "instructor").await;
    let student = actor(&pool, "paid-student@example.com", "student").await;
    let student_id: Uuid =
        sqlx::query_scalar("SELECT id FROM users WHERE email='paid-student@example.com'")
            .fetch_one(&pool)
            .await
            .unwrap();
    sqlx::query("INSERT INTO user_wallets(user_id,address) VALUES($1,'0x0000000000000000000000000000000000000001')")
        .bind(student_id)
        .execute(&pool)
        .await
        .unwrap();
    let app = app(AppState::new(pool.clone(), config()));
    let input = json!({"title":"Khóa học trả phí","description":"Khóa học kiểm thử thanh toán bằng token.","category":"Blockchain","level":"Cơ bản","pass_score":70,"price_tokens":25});
    let (status, course, _) = call(&app, "POST", "/api/courses", Some(&teacher), input).await;
    assert_eq!(status, StatusCode::OK, "{course}");
    let id = course["id"].as_str().unwrap();
    let (status, detail, _) = call(
        &app,
        "GET",
        &format!("/api/courses/{id}"),
        Some(&teacher),
        json!({}),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(detail["course"]["price_tokens"], 25);
    assert_eq!(
        call(
            &app,
            "PUT",
            &format!("/api/courses/{id}/price"),
            Some(&other),
            json!({"price_tokens":30})
        )
        .await
        .0,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        call(
            &app,
            "PUT",
            &format!("/api/courses/{id}/price"),
            Some(&teacher),
            json!({"price_tokens":30})
        )
        .await
        .0,
        StatusCode::OK
    );
    let (_, detail, _) = call(
        &app,
        "GET",
        &format!("/api/courses/{id}"),
        Some(&teacher),
        json!({}),
    )
    .await;
    assert_eq!(detail["course"]["price_tokens"], 30);
    let (status, error, _) = call(
        &app,
        "POST",
        &format!("/api/courses/{id}/enroll"),
        Some(&student),
        json!({}),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{error}");
    let (status, error, _) = call(
        &app,
        "POST",
        &format!("/api/courses/{id}/enroll"),
        Some(&student),
        json!({"payment_tx_hash":"0x0000000000000000000000000000000000000000000000000000000000000001"}),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{error}");
    let (status, info, _) = call(&app, "GET", "/api/token/info", None, json!({})).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(info["configured"], false);
}

#[sqlx::test(migrations = "./migrations")]
async fn notifications_are_user_scoped_and_mark_read(pool: PgPool) {
    let student = actor(&pool, "notifications@example.com", "student").await;
    let other = actor(&pool, "other-notifications@example.com", "student").await;
    let student_id: Uuid =
        sqlx::query_scalar("SELECT id FROM users WHERE email='notifications@example.com'")
            .fetch_one(&pool)
            .await
            .unwrap();
    let other_id: Uuid =
        sqlx::query_scalar("SELECT id FROM users WHERE email='other-notifications@example.com'")
            .fetch_one(&pool)
            .await
            .unwrap();
    let mut ids = Vec::new();
    for index in 0..3 {
        let id = Uuid::new_v4();
        ids.push(id);
        sqlx::query("INSERT INTO notifications(id,user_id,kind,title,body,link) VALUES($1,$2,'test',$3,'Nội dung thông báo','/certificates')")
            .bind(id)
            .bind(student_id)
            .bind(format!("Thông báo {index}"))
            .execute(&pool)
            .await
            .unwrap();
    }
    let other_notification = Uuid::new_v4();
    sqlx::query("INSERT INTO notifications(id,user_id,kind,title,body) VALUES($1,$2,'test','Của người khác','Không được đọc')")
        .bind(other_notification)
        .bind(other_id)
        .execute(&pool)
        .await
        .unwrap();
    let app = app(AppState::new(pool.clone(), config()));
    let (status, body, _) = call(
        &app,
        "GET",
        "/api/my/notifications?page=1&limit=2",
        Some(&student),
        json!({}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body["total"], 3);
    assert_eq!(body["unread"], 3);
    assert_eq!(body["items"].as_array().unwrap().len(), 2);
    let (status, body, _) = call(
        &app,
        "GET",
        "/api/my/notifications/unread-count",
        Some(&student),
        json!({}),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["unread"], 3);
    assert_eq!(
        call(
            &app,
            "POST",
            &format!("/api/my/notifications/{}/read", ids[0]),
            Some(&student),
            json!({})
        )
        .await
        .0,
        StatusCode::OK
    );
    assert_eq!(
        call(
            &app,
            "POST",
            &format!("/api/my/notifications/{other_notification}/read"),
            Some(&student),
            json!({})
        )
        .await
        .0,
        StatusCode::NOT_FOUND
    );
    assert_eq!(
        call(
            &app,
            "POST",
            "/api/my/notifications/read-all",
            Some(&student),
            json!({})
        )
        .await
        .0,
        StatusCode::OK
    );
    let (_, body, _) = call(
        &app,
        "GET",
        "/api/my/notifications",
        Some(&student),
        json!({}),
    )
    .await;
    assert_eq!(body["unread"], 0);
    assert_eq!(
        call(
            &app,
            "GET",
            "/api/my/notifications",
            Some(&other),
            json!({})
        )
        .await
        .1["total"],
        1
    );
}

#[sqlx::test(migrations = "./migrations")]
async fn wallet_signature_ownership_replay_and_expiry(pool: PgPool) {
    use ethers_signers::{LocalWallet, Signer};
    let student = actor(&pool, "wallet-a@example.com", "student").await;
    let other = actor(&pool, "wallet-b@example.com", "student").await;
    let app = app(AppState::new(pool.clone(), config()));
    let wallet = LocalWallet::new(&mut rand::thread_rng());
    let wrong = LocalWallet::new(&mut rand::thread_rng());
    let address = format!("{:#x}", wallet.address());
    let (status, challenge, _) = call(
        &app,
        "POST",
        "/api/my/wallet/challenge",
        Some(&student),
        json!({"address":address}),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert!(
        challenge["message"]
            .as_str()
            .unwrap()
            .contains("Chain ID: 11155111")
    );
    let message = challenge["message"].as_str().unwrap();
    let bad = format!(
        "0x{}",
        hex::encode(wrong.sign_message(message).await.unwrap().to_vec())
    );
    assert_eq!(
        call(
            &app,
            "POST",
            "/api/my/wallet/verify",
            Some(&student),
            json!({"challenge_id":challenge["challenge_id"],"signature":bad})
        )
        .await
        .0,
        StatusCode::BAD_REQUEST
    );
    let signature = format!(
        "0x{}",
        hex::encode(wallet.sign_message(message).await.unwrap().to_vec())
    );
    let body = json!({"challenge_id":challenge["challenge_id"],"signature":signature});
    assert_eq!(
        call(
            &app,
            "POST",
            "/api/my/wallet/verify",
            Some(&other),
            body.clone()
        )
        .await
        .0,
        StatusCode::BAD_REQUEST
    );
    assert_eq!(
        call(
            &app,
            "POST",
            "/api/my/wallet/verify",
            Some(&student),
            body.clone()
        )
        .await
        .0,
        StatusCode::OK
    );
    assert_eq!(
        call(&app, "POST", "/api/my/wallet/verify", Some(&student), body)
            .await
            .0,
        StatusCode::BAD_REQUEST
    );
    assert_eq!(
        call(&app, "GET", "/api/my/wallet", Some(&student), json!({}))
            .await
            .1["wallet"]["address"],
        address
    );
    let (_, challenge, _) = call(
        &app,
        "POST",
        "/api/my/wallet/challenge",
        Some(&other),
        json!({"address":address}),
    )
    .await;
    let signature = format!(
        "0x{}",
        hex::encode(
            wallet
                .sign_message(challenge["message"].as_str().unwrap())
                .await
                .unwrap()
                .to_vec()
        )
    );
    assert_eq!(
        call(
            &app,
            "POST",
            "/api/my/wallet/verify",
            Some(&other),
            json!({"challenge_id":challenge["challenge_id"],"signature":signature})
        )
        .await
        .0,
        StatusCode::CONFLICT
    );
    sqlx::query("UPDATE wallet_challenges SET expires_at=now()-interval '1 minute'")
        .execute(&pool)
        .await
        .unwrap();
    assert_eq!(
        call(
            &app,
            "POST",
            "/api/my/wallet/verify",
            Some(&other),
            json!({"challenge_id":challenge["challenge_id"],"signature":signature})
        )
        .await
        .0,
        StatusCode::BAD_REQUEST
    );
}

#[sqlx::test(migrations = "./migrations")]
async fn v2_learning_and_instructor_features(pool: PgPool) {
    let teacher = actor(&pool, "v2-teacher@example.com", "instructor").await;
    let student = actor(&pool, "v2-student@example.com", "student").await;
    let admin = actor(&pool, "v2-admin@example.com", "admin").await;
    let app = app(AppState::new(pool.clone(), config()));

    let (status, course, _) = call(
        &app,
        "POST",
        "/api/courses",
        Some(&teacher),
        json!({
            "title":"Khóa V2","description":"Mô tả khóa học V2 đủ dài.",
            "category":"Blockchain","level":"Cơ bản","pass_score":60,
            "price_tokens":0,"quiz_question_count":1,"quiz_time_limit_minutes":15,
            "randomize_questions":true,"randomize_options":false,"require_assignments":true
        }),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{course}");
    let cid = course["id"].as_str().unwrap();

    let (status, section, _) = call(
        &app,
        "POST",
        &format!("/api/courses/{cid}/sections"),
        Some(&teacher),
        json!({"title":"Chương V2"}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{section}");
    let section_id = section["id"].as_str().unwrap();

    let (status, lesson, _) = call(
        &app,
        "POST",
        &format!("/api/courses/{cid}/lessons"),
        Some(&teacher),
        json!({"title":"Bài V2","content":"Nội dung bài V2 đủ dài.","position":1,"section_id":section_id}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{lesson}");
    let lesson_id = lesson["id"].as_str().unwrap();

    let (status, question, _) = call(
        &app,
        "POST",
        &format!("/api/courses/{cid}/questions"),
        Some(&teacher),
        json!({
            "prompt":"Câu nhiều đáp án V2?","options":["A","B","C"],
            "correct_indices":[0,2],"type":"multiple","difficulty":"hard","topic":"V2"
        }),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{question}");

    let (status, pending, _) = call(
        &app,
        "POST",
        &format!("/api/courses/{cid}/publish"),
        Some(&teacher),
        json!({"published":true}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{pending}");
    assert_eq!(pending["pending"], true);
    assert_eq!(
        call(
            &app,
            "POST",
            &format!("/api/admin/courses/{cid}/review"),
            Some(&admin),
            json!({"approve":true})
        )
        .await
        .0,
        StatusCode::OK
    );

    assert_eq!(
        call(
            &app,
            "POST",
            &format!("/api/courses/{cid}/enroll"),
            Some(&student),
            json!({})
        )
        .await
        .0,
        StatusCode::OK
    );
    assert_eq!(
        call(
            &app,
            "POST",
            &format!("/api/lessons/{lesson_id}/complete"),
            Some(&student),
            json!({})
        )
        .await
        .0,
        StatusCode::OK
    );

    // Personal notes and bookmarks.
    assert_eq!(
        call(
            &app,
            "PUT",
            &format!("/api/lessons/{lesson_id}/note"),
            Some(&student),
            json!({"content":"Ghi chú V2"})
        )
        .await
        .0,
        StatusCode::OK
    );
    let (_, note, _) = call(
        &app,
        "GET",
        &format!("/api/lessons/{lesson_id}/note"),
        Some(&student),
        json!({}),
    )
    .await;
    assert_eq!(note["content"], "Ghi chú V2");
    assert_eq!(
        call(
            &app,
            "POST",
            &format!("/api/lessons/{lesson_id}/bookmark"),
            Some(&student),
            json!({})
        )
        .await
        .0,
        StatusCode::OK
    );

    // Q&A and announcement.
    let (status, discussion, _) = call(
        &app,
        "POST",
        &format!("/api/courses/{cid}/discussions"),
        Some(&student),
        json!({"title":"Câu hỏi V2","body":"Nội dung câu hỏi V2 đủ dài."}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{discussion}");
    let did = discussion["id"].as_str().unwrap();
    assert_eq!(
        call(
            &app,
            "POST",
            &format!("/api/discussions/{did}/answers"),
            Some(&teacher),
            json!({"body":"Trả lời của giảng viên"})
        )
        .await
        .0,
        StatusCode::OK
    );
    assert_eq!(
        call(
            &app,
            "POST",
            &format!("/api/discussions/{did}/resolve"),
            Some(&teacher),
            json!({})
        )
        .await
        .0,
        StatusCode::OK
    );
    assert_eq!(
        call(
            &app,
            "POST",
            &format!("/api/courses/{cid}/announcements"),
            Some(&teacher),
            json!({"title":"Thông báo V2","body":"Nội dung thông báo V2 đủ dài."})
        )
        .await
        .0,
        StatusCode::OK
    );

    // Assignment submission and grading.
    let (status, assignment, _) = call(
        &app,
        "POST",
        &format!("/api/courses/{cid}/assignments"),
        Some(&teacher),
        json!({"title":"Bài tập V2","description":"Mô tả bài tập V2 đủ dài.","max_score":10}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{assignment}");
    let aid = assignment["id"].as_str().unwrap();
    assert_eq!(
        call(
            &app,
            "POST",
            &format!("/api/assignments/{aid}/submit"),
            Some(&student),
            json!({"content":"Bài làm V2"})
        )
        .await
        .0,
        StatusCode::OK
    );
    let (_, submissions, _) = call(
        &app,
        "GET",
        &format!("/api/assignments/{aid}/submissions"),
        Some(&teacher),
        json!({}),
    )
    .await;
    let sid = submissions[0]["id"].as_str().unwrap();
    assert_eq!(
        call(
            &app,
            "PUT",
            &format!("/api/submissions/{sid}/grade"),
            Some(&teacher),
            json!({"score":9,"feedback":"Tốt"})
        )
        .await
        .0,
        StatusCode::OK
    );
    let (_, gradebook, _) = call(
        &app,
        "GET",
        &format!("/api/courses/{cid}/grades"),
        Some(&teacher),
        json!({}),
    )
    .await;
    assert_eq!(gradebook[0]["assignments_graded"], 1);

    // Quiz session, multiple choice submission and per-attempt review.
    let (status, session, _) = call(
        &app,
        "GET",
        &format!("/api/courses/{cid}/quiz"),
        Some(&student),
        json!({}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{session}");
    assert_eq!(session["questions"].as_array().unwrap().len(), 1);
    assert!(session["expires_at"].is_string());
    let qid = session["questions"][0]["id"].as_str().unwrap();
    let session_id = session["session_id"].as_str().unwrap();
    let (status, result, _) = call(
        &app,
        "POST",
        &format!("/api/courses/{cid}/quiz"),
        Some(&student),
        json!({"session_id":session_id,"answers":{qid:[2,0]}}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{result}");
    assert_eq!(result["score"], 100);
    assert_eq!(
        call(
            &app,
            "GET",
            &format!(
                "/api/courses/{cid}/quiz/review?attempt_id={}",
                result["id"].as_str().unwrap()
            ),
            Some(&student),
            json!({})
        )
        .await
        .0,
        StatusCode::OK
    );

    // Profile, portfolio, search and badges.
    assert_eq!(
        call(
            &app,
            "PUT",
            "/api/my/profile",
            Some(&student),
            json!({
                "name":"Học viên V2","headline":"Học Web3","bio":"Giới thiệu V2",
                "public_slug":"v2-student","portfolio_public":true
            })
        )
        .await
        .0,
        StatusCode::OK
    );
    assert_eq!(
        call(
            &app,
            "GET",
            "/api/public/portfolio/v2-student",
            None,
            json!({})
        )
        .await
        .0,
        StatusCode::OK
    );
    assert_eq!(
        call(&app, "GET", "/api/my/badges", Some(&student), json!({}))
            .await
            .0,
        StatusCode::OK
    );
    assert_eq!(
        call(&app, "GET", "/api/search?q=V2", Some(&student), json!({}))
            .await
            .0,
        StatusCode::OK
    );

    // Coupon only applies to paid courses; update price and validate.
    assert_eq!(
        call(
            &app,
            "PUT",
            &format!("/api/courses/{cid}/price"),
            Some(&teacher),
            json!({"price_tokens":100})
        )
        .await
        .0,
        StatusCode::OK
    );
    assert_eq!(
        call(
            &app,
            "POST",
            "/api/manage/coupons",
            Some(&teacher),
            json!({"code":"V2-20","course_id":cid,"discount_type":"percent","discount_value":20})
        )
        .await
        .0,
        StatusCode::OK
    );
    let (status, quote, _) = call(
        &app,
        "POST",
        &format!("/api/courses/{cid}/coupon"),
        Some(&student),
        json!({"code":"V2-20"}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{quote}");
    assert_eq!(quote["final_price"], 80);
}

#[sqlx::test(migrations = "./migrations")]
async fn v2_two_factor_email_and_pdf(pool: PgPool) {
    use totp_rs::{Algorithm, Secret, TOTP};
    let student = actor(&pool, "v2-2fa@example.com", "student").await;
    let app = app(AppState::new(pool.clone(), config()));
    let (status, setup, _) =
        call(&app, "POST", "/api/my/2fa/setup", Some(&student), json!({})).await;
    assert_eq!(status, StatusCode::OK, "{setup}");
    let secret = setup["secret"].as_str().unwrap();
    let totp = TOTP::new(
        Algorithm::SHA1,
        6,
        1,
        30,
        Secret::Encoded(secret.to_owned()).to_bytes().unwrap(),
        None,
        String::new(),
    )
    .unwrap();
    let code = totp.generate_current().unwrap();
    let (status, enabled, _) = call(
        &app,
        "POST",
        "/api/my/2fa/enable",
        Some(&student),
        json!({"code":code}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{enabled}");
    assert_eq!(enabled["recovery_codes"].as_array().unwrap().len(), 8);
    let (status, _challenge, _) = call(
        &app,
        "POST",
        "/api/auth/login",
        None,
        json!({"email":"v2-2fa@example.com","password":"unused"}),
    )
    .await;
    // The actor helper uses an unusable password hash; login must fail, not create a 2FA challenge.
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    // Disable 2FA through a direct password update in this synthetic actor is not useful;
    // the endpoint contract is covered by the setup/enable flow above.

    // Registration queues an email with a one-time verification token.
    let (status, _, _) = call(
        &app,
        "POST",
        "/api/auth/register",
        None,
        json!({"email":"v2-mail@example.com","name":"Mail V2","password":"TestPass@2026"}),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let email_text: String = sqlx::query_scalar(
        "SELECT text FROM email_outbox WHERE to_email='v2-mail@example.com' ORDER BY created_at DESC LIMIT 1",
    ).fetch_one(&pool).await.unwrap();
    let token = email_text
        .split("token=")
        .nth(1)
        .unwrap()
        .split_whitespace()
        .next()
        .unwrap();
    assert_eq!(
        call(
            &app,
            "POST",
            "/api/auth/verify-email",
            None,
            json!({"token":token})
        )
        .await
        .0,
        StatusCode::OK
    );

    // Direct certificate row + PDF generation.
    let course_id = Uuid::new_v4();
    let user_id: Uuid = sqlx::query_scalar("SELECT id FROM users WHERE email='v2-2fa@example.com'")
        .fetch_one(&pool)
        .await
        .unwrap();
    sqlx::query("INSERT INTO courses(id,instructor_id,title,description,category,level,published,approval_status) VALUES($1,$2,'Khóa PDF','Mô tả khóa PDF đủ dài','Blockchain','Cơ bản',true,'approved')")
        .bind(course_id).bind(user_id).execute(&pool).await.unwrap();
    let certificate_id = Uuid::new_v4();
    sqlx::query("INSERT INTO certificates(id,user_id,course_id,course_title,score,issued_at,payload,digest,chain_key,status,chain_id,contract_address) VALUES($1,$2,$3,'Khóa PDF',90,now(),'{}','0xabc','0xdef','confirmed',11155111,'0x0000000000000000000000000000000000000001')")
        .bind(certificate_id).bind(user_id).bind(course_id).execute(&pool).await.unwrap();
    let request = Request::builder()
        .method("GET")
        .uri(format!("/api/certificates/{certificate_id}/pdf"))
        .header("cookie", &student)
        .body(Body::empty())
        .unwrap();
    let response = app.clone().oneshot(request).await.unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    assert_eq!(
        response.headers().get("content-type").unwrap(),
        "application/pdf"
    );
}
