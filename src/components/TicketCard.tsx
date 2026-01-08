import React, { useState } from 'react';
import { JiraTicket, ISSUE_TYPE_COLORS } from '../types/jira.types';
import './TicketCard.css';

interface TicketCardProps {
  ticket: JiraTicket;
  level?: 'story' | 'task' | 'subtask';
}

export const TicketCard: React.FC<TicketCardProps> = ({ ticket, level = 'story' }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const hasChildren = ticket.children && ticket.children.length > 0;
  const hasSubtasks = ticket.subtasks && ticket.subtasks.length > 0;

  const getPriorityColor = (priority: string) => {
    switch (priority.toLowerCase()) {
      case 'highest':
      case 'high':
        return '#ff5630';
      case 'medium':
        return '#ff991f';
      case 'low':
      case 'lowest':
        return '#36b37e';
      default:
        return '#6b778c';
    }
  };

  const getIssueTypeColor = (issueType: string) => {
    return ISSUE_TYPE_COLORS[issueType] || '#6b778c';
  };

  const getTotalStoryPoints = (): number => {
    let total = ticket.storyPoints || 0;
    
    // Add story points from child tasks
    if (hasChildren) {
      ticket.children!.forEach(child => {
        total += child.storyPoints || 0;
        
        // Add story points from subtasks of child tasks
        if (child.subtasks && child.subtasks.length > 0) {
          child.subtasks.forEach(subtask => {
            total += subtask.storyPoints || 0;
          });
        }
      });
    }
    
    // Add story points from direct subtasks (if no children)
    if (hasSubtasks && !hasChildren) {
      ticket.subtasks!.forEach(subtask => {
        total += subtask.storyPoints || 0;
      });
    }
    
    return total;
  };

  const getChildCount = (): number => {
    let count = 0;
    if (hasChildren) {
      count += ticket.children!.length;
      ticket.children!.forEach(child => {
        if (child.subtasks) {
          count += child.subtasks.length;
        }
      });
    } else if (hasSubtasks) {
      count += ticket.subtasks!.length;
    }
    return count;
  };

  const toggleExpand = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hasChildren || hasSubtasks) {
      setIsExpanded(!isExpanded);
    }
  };

  const canExpand = hasChildren || hasSubtasks;

  return (
    <div className={`ticket-card ticket-card-${level}`}>
      <div className="ticket-header">
        <div className="ticket-header-left">
          {canExpand && (
            <button 
              className={`expand-button ${isExpanded ? 'expanded' : ''}`}
              onClick={toggleExpand}
              title={isExpanded ? 'Collapse' : 'Expand'}
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
                <path d="M4 2l4 4-4 4" />
              </svg>
            </button>
          )}
          <span className="ticket-key">{ticket.key}</span>
          {canExpand && (
            <span className="child-count" title={`${getChildCount()} items`}>
              {getChildCount()}
            </span>
          )}
        </div>
        <div className="ticket-badges">
          {(ticket.storyPoints !== undefined && ticket.storyPoints !== null) || canExpand ? (
            <span 
              className="story-points" 
              title={canExpand ? `Total: ${getTotalStoryPoints()} Story Points` : `${ticket.storyPoints} Story Points`}
            >
              {canExpand ? getTotalStoryPoints() : ticket.storyPoints}
            </span>
          ) : null}
          <span
            className="ticket-priority"
            style={{ backgroundColor: getPriorityColor(ticket.priority) }}
          >
            {ticket.priority}
          </span>
        </div>
      </div>
      
      <h4 className="ticket-summary">{ticket.summary}</h4>
      
      <div className="ticket-footer">
        <span
          className="ticket-type"
          style={{ 
            backgroundColor: getIssueTypeColor(ticket.issueType),
            color: 'white'
          }}
        >
          {ticket.issueType}
        </span>
        {ticket.assignee && (
          <div className="ticket-assignee">
            <img
              src={ticket.assignee.avatarUrl}
              alt={ticket.assignee.displayName}
              className="assignee-avatar"
              title={ticket.assignee.displayName}
            />
            <span className="assignee-name">{ticket.assignee.displayName}</span>
          </div>
        )}
      </div>

      {/* Child Tasks (Dev, Test, etc.) */}
      {hasChildren && isExpanded && (
        <div className="children-container">
          <div className="children-header">
            <span>Tasks ({ticket.children!.length})</span>
          </div>
          <div className="children-list">
            {ticket.children!.map(child => (
              <TicketCard key={child.id} ticket={child} level="task" />
            ))}
          </div>
        </div>
      )}

      {/* Direct Subtasks (if no children) */}
      {hasSubtasks && !hasChildren && isExpanded && (
        <div className="children-container">
          <div className="children-header">
            <span>Subtasks ({ticket.subtasks!.length})</span>
          </div>
          <div className="children-list">
            {ticket.subtasks!.map(subtask => (
              <TicketCard key={subtask.id} ticket={subtask} level="subtask" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};