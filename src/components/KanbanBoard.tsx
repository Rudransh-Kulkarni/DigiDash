import React from 'react';
import { KanbanColumn } from '../types/jira.types';
import { TicketCard } from './TicketCard';
import './KanbanBoard.css';

interface KanbanBoardProps {
  columns: KanbanColumn[];
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({ columns }) => {
  return (
    <div className="kanban-board">
      {columns.map(column => (
        <div key={column.id} className="kanban-column">
          <div className="column-header">
            <h3>{column.title}</h3>
            <span className="ticket-count">{column.tickets.length}</span>
          </div>
          <div className="column-content">
            {column.tickets.map(ticket => (
              <TicketCard key={ticket.id} ticket={ticket} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};