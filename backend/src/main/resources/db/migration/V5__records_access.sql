-- V5: medical records, versions, access requests & permissions
CREATE TABLE medical_records (
    id              UUID PRIMARY KEY,
    patient_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title           VARCHAR(200) NOT NULL,
    category        VARCHAR(30) NOT NULL,
    description     TEXT,
    object_key      VARCHAR(300) NOT NULL,
    file_name       VARCHAR(255) NOT NULL,
    content_type    VARCHAR(100) NOT NULL,
    size_bytes      BIGINT NOT NULL,
    current_version INT NOT NULL DEFAULT 1,
    date_occurred   DATE,
    uploaded_by     UUID NOT NULL REFERENCES users(id),
    deleted         BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    version         BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_record_category CHECK (category IN ('LAB_REPORT','PRESCRIPTION','IMAGING','DISCHARGE_SUMMARY','VACCINATION','OTHER'))
);

CREATE INDEX idx_records_patient ON medical_records(patient_id, created_at DESC);
CREATE INDEX idx_records_category ON medical_records(category);

CREATE TABLE medical_record_versions (
    id           UUID PRIMARY KEY,
    record_id    UUID NOT NULL REFERENCES medical_records(id) ON DELETE CASCADE,
    version      INT NOT NULL,
    object_key   VARCHAR(300) NOT NULL,
    file_name    VARCHAR(255) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    size_bytes   BIGINT NOT NULL,
    uploaded_by  UUID NOT NULL REFERENCES users(id),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (record_id, version)
);

CREATE INDEX idx_record_versions_record ON medical_record_versions(record_id, version DESC);

CREATE TABLE access_requests (
    id            UUID PRIMARY KEY,
    patient_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    doctor_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    record_id     UUID REFERENCES medical_records(id) ON DELETE CASCADE,
    reason        TEXT,
    status        VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    decision_note TEXT,
    requested_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    decided_at    TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    version       BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_access_status CHECK (status IN ('PENDING','APPROVED','REJECTED','EXPIRED','REVOKED'))
);

CREATE INDEX idx_access_req_patient ON access_requests(patient_id, status);
CREATE INDEX idx_access_req_doctor ON access_requests(doctor_id, status);

CREATE TABLE record_permissions (
    id                 UUID PRIMARY KEY,
    patient_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    doctor_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    record_id          UUID REFERENCES medical_records(id) ON DELETE CASCADE,
    access_request_id  UUID REFERENCES access_requests(id) ON DELETE SET NULL,
    granted_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at         TIMESTAMPTZ,
    revoked_at         TIMESTAMPTZ,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    version            BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX idx_perm_patient_doctor ON record_permissions(patient_id, doctor_id);
CREATE INDEX idx_perm_doctor ON record_permissions(doctor_id);
