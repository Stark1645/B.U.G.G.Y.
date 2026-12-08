import React from 'react';
import { AlertTriangle, Check, X, ShieldAlert } from 'lucide-react';
import { ApprovalsAPI } from '../services/api';

const ApprovalDialog = ({ pendingApprovals, onDecision }) => {
  if (!pendingApprovals || pendingApprovals.length === 0) return null;

  const current = pendingApprovals[0];

  const handleDecision = async (approved) => {
    try {
      await ApprovalsAPI.decide(current.task_id, approved);
      if (onDecision) onDecision(current.task_id, approved);
    } catch (e) {
      console.error('Error recording approval decision:', e);
    }
  };

  return (
    <div className="approval-overlay">
      <div className="approval-card">
        <div className="approval-header">
          <ShieldAlert size={24} />
          <span>USER CONFIRMATION REQUIRED</span>
        </div>

        <div className="approval-body">
          <div style={{ fontWeight: 600, fontSize: '15px', marginBottom: 8, color: '#ffffff' }}>
            {current.goal}
          </div>
          <div style={{ color: 'var(--text-muted)', marginBottom: 12 }}>
            {current.summary}
          </div>

          <div style={{
            background: 'rgba(245, 158, 11, 0.1)',
            border: '1px solid rgba(245, 158, 11, 0.3)',
            borderRadius: '8px',
            padding: '12px',
            fontSize: '13px',
            color: '#fbbf24',
            marginBottom: 16
          }}>
            <strong>Safety Check:</strong> {current.reason || 'This operation modifies file system or application state.'}
            {current.step && (
              <div style={{ marginTop: 6, fontFamily: 'var(--font-mono)', fontSize: '12px' }}>
                Executing: {current.step.tool_name}
              </div>
            )}
          </div>

          <div style={{ fontSize: '13px', color: 'var(--text-dim)' }}>
            Do you grant BUGGY permission to proceed with this operation, boss?
          </div>
        </div>

        <div className="approval-actions">
          <button className="btn-decline" onClick={() => handleDecision(false)}>
            <X size={16} style={{ display: 'inline', marginRight: 4 }} /> Decline
          </button>
          <button className="btn-approve" onClick={() => handleDecision(true)}>
            <Check size={16} style={{ display: 'inline', marginRight: 4 }} /> Approve & Execute
          </button>
        </div>
      </div>
    </div>
  );
};

export default ApprovalDialog;
