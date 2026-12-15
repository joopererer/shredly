//! Safe trash adapter abstraction (reserved for M4).
//!
//! No real filesystem deletion or trash calls are linked or permitted in M0.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TrashError {
    NotImplementedInM0,
}

pub trait TrashAdapter: Send + Sync {
    fn move_to_trash(&self, _job_id: &str) -> Result<(), TrashError>;
}

#[derive(Debug, Default)]
pub struct DisabledTrashAdapter;

impl TrashAdapter for DisabledTrashAdapter {
    fn move_to_trash(&self, _job_id: &str) -> Result<(), TrashError> {
        Err(TrashError::NotImplementedInM0)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn disabled_adapter_rejects_trash_in_m0() {
        let adapter = DisabledTrashAdapter;
        assert_eq!(
            adapter.move_to_trash("job-1"),
            Err(TrashError::NotImplementedInM0)
        );
    }
}
