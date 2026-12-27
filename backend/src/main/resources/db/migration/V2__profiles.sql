-- V2: profiles, availability slots, doctor notes
CREATE TABLE patient_profiles (
    id                      UUID PRIMARY KEY,
    user_id                 UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    date_of_birth           DATE,
    gender                  VARCHAR(20),
    blood_group             VARCHAR(10),
    address                 VARCHAR(300),
    allergies               TEXT,
    medical_history         TEXT,
    emergency_contact_name  VARCHAR(100),
    emergency_contact_phone VARCHAR(30),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    version                 BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_gender CHECK (gender IS NULL OR gender IN ('MALE','FEMALE','OTHER'))
);

CREATE TABLE doctor_profiles (
    id                UUID PRIMARY KEY,
    user_id           UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    specialization    VARCHAR(100) NOT NULL,
    qualifications    VARCHAR(255) NOT NULL,
    experience_years  INT NOT NULL DEFAULT 0,
    license_number    VARCHAR(100) NOT NULL,
    clinic_name       VARCHAR(150),
    address           VARCHAR(300),
    city              VARCHAR(100),
    consultation_fee  NUMERIC(10,2) NOT NULL DEFAULT 0,
    bio               TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    version           BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX idx_doctor_city ON doctor_profiles(city);
CREATE INDEX idx_doctor_spec ON doctor_profiles(specialization);

CREATE TABLE diagnostic_centers (
    id               UUID PRIMARY KEY,
    user_id          UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    center_name      VARCHAR(150) NOT NULL,
    license_number   VARCHAR(100) NOT NULL,
    description      TEXT,
    address          VARCHAR(300),
    city             VARCHAR(100),
    phone            VARCHAR(30),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    version          BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX idx_center_city ON diagnostic_centers(city);

CREATE TABLE availability_slots (
    id          UUID PRIMARY KEY,
    owner_type  VARCHAR(10) NOT NULL,
    owner_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    start_time  TIMESTAMPTZ NOT NULL,
    end_time    TIMESTAMPTZ NOT NULL,
    status      VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    version     BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_slot_owner CHECK (owner_type IN ('DOCTOR','CENTER')),
    CONSTRAINT chk_slot_status CHECK (status IN ('AVAILABLE','BOOKED','BLOCKED')),
    CONSTRAINT chk_slot_range CHECK (end_time > start_time)
);

CREATE INDEX idx_slots_owner ON availability_slots(owner_type, owner_id, start_time);
CREATE UNIQUE INDEX uq_slots_owner_start ON availability_slots(owner_type, owner_id, start_time);

CREATE TABLE patient_notes (
    id             UUID PRIMARY KEY,
    patient_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    doctor_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    note           TEXT NOT NULL,
    follow_up_date DATE,
    follow_up_reminded BOOLEAN NOT NULL DEFAULT FALSE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    version        BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX idx_notes_patient ON patient_notes(patient_id, created_at DESC);
CREATE INDEX idx_notes_followup ON patient_notes(follow_up_date) WHERE follow_up_date IS NOT NULL;
