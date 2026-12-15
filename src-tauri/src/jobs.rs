//! Job registry and authorization state machine (reserved for M4).
//!
//! M0 intentionally leaves real file job authorization unimplemented.
//! Trash operations will only accept backend-issued job IDs after explicit
//! user authorization and file-identity verification.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum JobMode {
    Simulation,
    Trash,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum JobState {
    Queued,
    Feeding,
    Shredding,
    PendingUndo,
    Committing,
    Completed,
    Cancelled,
    Failed,
    Unknown,
}
