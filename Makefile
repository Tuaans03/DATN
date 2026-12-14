SHELL := /bin/bash

.PHONY: help db seed seed-courses seed-course-activity seed-reviews seed-diverse seed-realistic be fe dev check-env test test-api test-contracts test-flow test-role-tx typecheck build check demo-cert demo-cert-revoked mint-course-certificates paid-course-demo test-sepolia

help:
	@echo "make db           - start PostgreSQL with Docker Compose"
	@echo "make seed         - create demo accounts and courses (BE/.env required)"
	@echo "make seed-courses - create 4 rich courses with 12 lessons each"
	@echo "make seed-course-activity - add realistic enrollments and quiz activity"
	@echo "make seed-reviews   - add realistic course reviews"
	@echo "make seed-realistic - enrich catalogue with instructors, covers, chapters and reviews"
	@echo "make seed-diverse   - add 4 diverse courses, 30 lessons, YouTube videos and demo learner"
	@echo "make be           - run Rust API on 127.0.0.1:8080"
	@echo "make fe           - run Next.js on 127.0.0.1:3000"
	@echo "make dev          - run database, API and web together"
	@echo "make check-env    - safe env/chain readiness report"
	@echo "make demo-cert    - create a valid certificate on Sepolia (uses ETH)"
	@echo "make demo-cert-revoked - create and revoke a demo certificate (uses ETH)"
	@echo "make mint-course-certificates - mint certificates for 4 rich courses (uses ETH)"
	@echo "make paid-course-demo - faucet EDU, pay for a course and mint certificate (uses ETH)"
	@echo "make test-sepolia - full mint/revoke test on Sepolia (uses ETH)"
	@echo "make test-role-tx  - end-to-end role flows to real Sepolia tx (uses ETH)"
	@echo "make test         - Rust + contract + frontend checks"
	@echo "make test-flow    - local Ganache API/worker end-to-end test"
	@echo "make build        - production build for frontend"
	@echo "make check        - full local verification"

db:
	docker compose up -d db

seed:
	cd BE && cargo run -- seed

seed-courses:
	node scripts/seed-courses.mjs

seed-course-activity:
	node scripts/seed-course-activity.mjs

seed-realistic:
	@set -a; . ./BE/.env; set +a; psql "$$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/seed-realistic-demo.sql

seed-reviews:
	node scripts/seed-reviews.mjs

seed-diverse:
	node scripts/seed-diverse-courses.mjs

be:
	cd BE && cargo run

fe:
	cd FE && npm run dev

dev:
	./scripts/dev.sh

check-env:
	cd SC && npm run check:env

demo-cert:
	cd SC && RUN_SEPOLIA_TESTS=1 npm run demo:certificate

demo-cert-revoked:
	cd SC && RUN_SEPOLIA_TESTS=1 npm run demo:certificate -- --revoke

mint-course-certificates:
	cd SC && RUN_SEPOLIA_TESTS=1 npm run mint:course-certificates

paid-course-demo:
	cd SC && RUN_SEPOLIA_TESTS=1 npm run paid-course-demo

test-sepolia:
	cd SC && RUN_SEPOLIA_TESTS=1 npm run test:sepolia

test-role-tx:
	node scripts/test-role-tx.mjs

test-api:
	cd BE && cargo test --locked

test-contracts:
	cd SC && npm test

test-flow:
	npm run test:chain-flow

scanner:
	cd BE && cargo run -- scanner

typecheck:
	cd FE && npm run typecheck

build:
	cd FE && npm run build

test: test-api test-contracts typecheck build

check: check-env test

