-- V6: prescriptions & notifications
CREATE TABLE prescriptions (
    id             UUID PRIMARY KEY,
    appointment_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
    patient_id     UUID NOT NULL REFERENCES users(id),
    doctor_id      UUID NOT NULL REFERENCES users(id),
    diagnosis      TEXT NOT NULL,
    notes          TEXT,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    version        BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX idx_rx_patient ON prescriptions(patient_id, created_at DESC);
CREATE INDEX idx_rx_doctor ON prescriptions(doctor_id, created_at DESC);

CREATE TABLE prescription_items (
    id              UUID PRIMARY KEY,
    prescription_id UUID NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
    medicine_name   VARCHAR(200) NOT NULL,
    dosage          VARCHAR(100) NOT NULL,
    frequency       VARCHAR(100) NOT NULL,
    duration        VARCHAR(100) NOT NULL,
    instructions    TEXT,
    sort_order      INT NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_rx_items_prescription ON prescription_items(prescription_id, sort_order);

CREATE TABLE notifications (
    id            UUID PRIMARY KEY,
    user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type          VARCHAR(40) NOT NULL,
    title         VARCHAR(200) NOT NULL,
    message       TEXT NOT NULL,
    link          VARCHAR(300),
    read_at       TIMESTAMPTZ,
    email_sent    BOOLEAN NOT NULL DEFAULT FALSE,
    email_attempts INT NOT NULL DEFAULT 0,
    email_error   VARCHAR(500),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user ON notifications(user_id, created_at DESC);
CREATE INDEX idx_notifications_unread ON notifications(user_id) WHERE read_at IS NULL;
CREATE INDEX idx_notifications_email_pending ON notifications(created_at) WHERE email_sent = FALSE;
