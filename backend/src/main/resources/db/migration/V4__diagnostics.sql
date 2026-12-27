-- V4: diagnostic centers, test catalog, test bookings
CREATE TABLE test_categories (
    id          UUID PRIMARY KEY,
    center_id   UUID NOT NULL REFERENCES diagnostic_centers(id) ON DELETE CASCADE,
    name        VARCHAR(100) NOT NULL,
    description TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    version     BIGINT NOT NULL DEFAULT 0,
    UNIQUE (center_id, name)
);

CREATE TABLE diagnostic_tests (
    id                        UUID PRIMARY KEY,
    center_id                 UUID NOT NULL REFERENCES diagnostic_centers(id) ON DELETE CASCADE,
    category_id               UUID REFERENCES test_categories(id) ON DELETE SET NULL,
    name                      VARCHAR(150) NOT NULL,
    code                      VARCHAR(50),
    price                     NUMERIC(10,2) NOT NULL,
    duration_minutes          INT,
    preparation_instructions TEXT,
    active                    BOOLEAN NOT NULL DEFAULT TRUE,
    created_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
    version                   BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_test_price CHECK (price >= 0)
);

CREATE INDEX idx_tests_center ON diagnostic_tests(center_id);
CREATE INDEX idx_tests_category ON diagnostic_tests(category_id);

CREATE TABLE test_bookings (
    id                 UUID PRIMARY KEY,
    patient_id         UUID NOT NULL REFERENCES users(id),
    center_id          UUID NOT NULL REFERENCES diagnostic_centers(id),
    test_id            UUID NOT NULL REFERENCES diagnostic_tests(id),
    slot_id            UUID NOT NULL REFERENCES availability_slots(id),
    status             VARCHAR(30) NOT NULL DEFAULT 'BOOKED',
    notes              TEXT,
    report_object_key  VARCHAR(300),
    report_file_name   VARCHAR(255),
    report_content_type VARCHAR(100),
    report_size        BIGINT,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    version            BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT chk_booking_status CHECK (status IN ('BOOKED','SAMPLE_COLLECTED','REPORT_READY','COMPLETED','CANCELLED','REJECTED'))
);

CREATE UNIQUE INDEX uq_test_booking_slot ON test_bookings(slot_id) WHERE status <> 'CANCELLED';
CREATE INDEX idx_test_bookings_patient ON test_bookings(patient_id, created_at DESC);
CREATE INDEX idx_test_bookings_center ON test_bookings(center_id, created_at DESC);
CREATE INDEX idx_test_bookings_status ON test_bookings(status);
