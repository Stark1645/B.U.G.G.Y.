import React from 'react';
import { PlayCircle, CheckCircle, Clock, AlertTriangle, XCircle, ShieldCheck } from 'lucide-react';
import { TasksAPI } from '../services/api';

const TaskMonitor = ({ currentTask, onTaskCancelled }) => {
  if (!currentTask) {
    return (
      <div className="glass-panel task-monitor">
        <div className="panel-header">
          <h3 className="panel-title">
            <Clock size={16} /> Task Execution Timeline
          </h3>
        </div>
        <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-dim)' }}>
          No active tasks in progress. Give BUGGY a goal or speak to begin.
        </div>
      </div>
    );
  }

  const handleCancel = async () => {
    try {
      await TasksAPI.cancelTask(currentTask.task_id);
      if (onTaskCancelled) onTaskCancelled(currentTask.task_id);
    } catch (e) {
      console.error('Error cancelling task:', e);
    }
  };

  const plan = currentTask.plan;
  const isRunning = !['COMPLETED', 'FAILED', 'CANCELLED'].includes(currentTask.state);

  return (
    <div className="glass-panel task-monitor">
      <div className="panel-header">
        <h3 className="panel-title">
          <Clock size={16} /> Task Execution Timeline
        </h3>
        {isRunning && (
          <button
            onClick={handleCancel}
            style={{
              background: 'transparent',
              border: '1px solid var(--rose-danger)',
              color: 'var(--rose-danger)',
              padding: '4px 10px',
              borderRadius: '6px',
              fontSize: '11px',
              fontWeight: '600'
            }}
          >
            Cancel Task
          </button>
        )}
      </div>

      <div className="task-card">
        <h4 className="task-goal-text">{currentTask.original_goal}</h4>
        <div className="task-meta">
          <span>ID: {currentTask.task_id}</span>
          <span style={{ color: isRunning ? 'var(--cyan-primary)' : 'var(--emerald-success)', fontWeight: 600 }}>
            STATE: {currentTask.state}
          </span>
        </div>
        {plan && (
          <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '8px' }}>
            {plan.summary}
          </div>
        )}
      </div>

      <div className="timeline-list">
        {plan && plan.steps && plan.steps.map((step) => {
          let icon = <Clock size={16} color="var(--text-dim)" />;
          let itemClass = 'pending';

          if (step.status === 'verified') {
            icon = <CheckCircle size={16} color="var(--emerald-success)" />;
            itemClass = 'verified';
          } else if (step.status === 'executing') {
            icon = <PlayCircle size={16} color="var(--cyan-primary)" />;
            itemClass = 'executing';
          } else if (step.status === 'failed') {
            icon = <XCircle size={16} color="var(--rose-danger)" />;
            itemClass = 'failed';
          }

          return (
            <div key={step.step_id} className={`timeline-item ${itemClass}`}>
              <div className="step-icon">{icon}</div>
              <div className="step-content">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="step-title">{step.title}</div>
                  <span className={`step-badge ${step.status === 'verified' ? 'badge-verified' : 'badge-executing'}`}>
                    {step.status}
                  </span>
                </div>
                <div className="step-desc">{step.description}</div>
                {step.tool_name && (
                  <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginTop: 4, fontFamily: 'var(--font-mono)' }}>
                    Tool: {step.tool_name} | Perm: L{step.permission_level}
                  </div>
                )}
                {step.verification_notes && (
                  <div style={{ fontSize: '11px', color: '#34d399', marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <ShieldCheck size={12} /> {step.verification_notes}
                  </div>
                )}
                {step.error && (
                  <div style={{ fontSize: '11px', color: 'var(--rose-danger)', marginTop: 4 }}>
                    {step.error}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default TaskMonitor;
