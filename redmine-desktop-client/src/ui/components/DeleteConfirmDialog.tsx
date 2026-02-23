import { Button } from './Button';

export interface DeleteConfirmDialogProps {
  serverName: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeleteConfirmDialog({ serverName, onConfirm, onCancel }: DeleteConfirmDialogProps) {
  return (
    <div className="modal-overlay">
      <div className="modal-content delete-confirm-dialog">
        <div className="modal-header">
          <h2>Delete Server Configuration</h2>
        </div>

        <div className="modal-body">
          <p>Are you sure you want to delete the server configuration:</p>
          <p className="server-name-highlight">
            <strong>{serverName}</strong>
          </p>
          <p className="warning-text">
            This action cannot be undone. The server configuration will be permanently removed.
          </p>
        </div>

        <div className="modal-footer">
          <Button onClick={onCancel} variant="secondary">
            Cancel
          </Button>
          <Button onClick={onConfirm} variant="danger">
            Delete
          </Button>
        </div>
      </div>
    </div>
  );
}
