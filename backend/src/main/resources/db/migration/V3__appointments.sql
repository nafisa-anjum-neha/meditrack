-- V3: appointments
CREATE TABLE appointments (
    id           UUID PRIMARY KEY,
    patient_id   UUID NOT NULL REFERENCES users(id),
    doctor_id    UUID NOT NULL REFERENCES users(id),
    slot_id      UUID NOT NULL REFERENCES availability_slots(id),
    status       VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED',
    reason       TEXT,
    notes        TEXT,
    cancel_note  TEXT,
    reminder_sent BOOLEAN NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    version      BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_appt_status CHECK (status IN ('SCHEDULED','COMPLETED','CANCELLED','NO_SHOW'))
);

-- Double-booking prevention: an active appointment may reference a slot only once
CREATE UNIQUE INDEX uq_appt_active_slot ON appointments(slot_id) WHERE status <> 'CANCELLED';
CREATE INDEX idx_appt_patient ON appointments(patient_id, created_at DESC);
CREATE INDEX idx_appt_doctor ON appointments(doctor_id, created_at DESC);
CREATE INDEX idx_appt_status ON appointments(status);
CREATE INDEX idx_appt_time ON appointments(created_at);
