package com.meditrack.doctor;

/** JPQL projection row for doctor search results. */
public record DoctorSearchRow(DoctorProfile profile, String firstName, String lastName) {}
