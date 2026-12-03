use aes_gcm::{
    Aes256Gcm, KeyInit,
    aead::{Aead, OsRng, rand_core::RngCore},
};
use base64::Engine;
use rand::Rng;
use sha2::{Digest, Sha256};
use totp_rs::{Algorithm, Secret, TOTP};

pub struct TwoFactor {
    key: [u8; 32],
}

impl TwoFactor {
    pub fn new(key: [u8; 32]) -> Self {
        Self { key }
    }

    fn cipher(&self) -> Aes256Gcm {
        Aes256Gcm::new_from_slice(&self.key).expect("32-byte key")
    }

    pub fn encrypt(&self, value: &str) -> anyhow::Result<String> {
        let mut nonce = [0u8; 12];
        OsRng.fill_bytes(&mut nonce);
        let encrypted = self
            .cipher()
            .encrypt((&nonce).into(), value.as_bytes())
            .map_err(|_| anyhow::anyhow!("cannot encrypt secret"))?;
        let mut payload = nonce.to_vec();
        payload.extend_from_slice(&encrypted);
        Ok(base64::engine::general_purpose::STANDARD.encode(payload))
    }

    pub fn decrypt(&self, value: &str) -> anyhow::Result<String> {
        let payload = base64::engine::general_purpose::STANDARD
            .decode(value)
            .map_err(|_| anyhow::anyhow!("invalid encrypted secret"))?;
        if payload.len() < 13 {
            anyhow::bail!("invalid encrypted secret");
        }
        let (nonce, ciphertext) = payload.split_at(12);
        let plain = self
            .cipher()
            .decrypt(nonce.into(), ciphertext)
            .map_err(|_| anyhow::anyhow!("cannot decrypt secret"))?;
        Ok(String::from_utf8(plain)?)
    }

    pub fn generate_secret() -> String {
        Secret::generate_secret().to_encoded().to_string()
    }

    pub fn otpauth_url(&self, email: &str, secret: &str) -> String {
        let label = urlencoding(&format!("Edu-Bchain:{email}"));
        format!(
            "otpauth://totp/{label}?secret={secret}&issuer=Edu-Bchain&algorithm=SHA1&digits=6&period=30"
        )
    }

    pub fn verify(&self, secret: &str, code: &str) -> bool {
        let code = code.trim().replace(' ', "");
        if code.len() != 6 || !code.chars().all(|c| c.is_ascii_digit()) {
            return false;
        }
        match TOTP::new(
            Algorithm::SHA1,
            6,
            1,
            30,
            Secret::Encoded(secret.to_owned())
                .to_bytes()
                .unwrap_or_default(),
            None,
            String::new(),
        ) {
            Ok(totp) => totp.check_current(&code).unwrap_or(false),
            Err(_) => false,
        }
    }

    pub fn recovery_codes() -> Vec<String> {
        let mut rng = rand::thread_rng();
        (0..8)
            .map(|_| {
                let raw: String = (0..8)
                    .map(|_| {
                        const CHARS: &[u8] = b"ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
                        CHARS[rng.gen_range(0..CHARS.len())] as char
                    })
                    .collect();
                format!("{}-{}", &raw[..4], &raw[4..])
            })
            .collect()
    }

    pub fn hash_recovery(code: &str) -> String {
        hex::encode(Sha256::digest(
            code.trim().to_uppercase().replace('-', "").as_bytes(),
        ))
    }

    pub fn find_recovery(hashes: &[String], code: &str) -> Option<usize> {
        let normalized = Self::hash_recovery(code);
        hashes
            .iter()
            .position(|hash| constant_time_eq(hash, &normalized))
    }
}

fn constant_time_eq(a: &str, b: &str) -> bool {
    if a.len() != b.len() {
        return false;
    }
    a.bytes()
        .zip(b.bytes())
        .fold(0u8, |acc, (x, y)| acc | (x ^ y))
        == 0
}

fn urlencoding(value: &str) -> String {
    value
        .replace('%', "%25")
        .replace(' ', "%20")
        .replace('@', "%40")
        .replace(':', "%3A")
}
