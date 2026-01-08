import React, { useState, useEffect } from 'react';
import { useJiraData } from '../hooks/useJiraData';
import { TeamSelector } from './TeamSelector';
import { KanbanBoard } from './KanbanBoard';
import './Dashboard.css';

export const Dashboard: React.FC = () => {
  const {
    teams,
    selectedTeam,
    selectedBoard,
    sprints,
    selectedSprint,
    columns,
    loading,
    refreshing,
    error,
    lastRefreshed,
    setSelectedTeam,
    setSelectedBoard,
    setSelectedSprint,
    refreshData,
  } = useJiraData();

  const [currentTime, setCurrentTime] = useState(new Date());

  // Update current time every second to recalculate "time ago"
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const formatLastRefreshed = (date: Date | null) => {
    if (!date) return 'Never';
    
    const diffMs = currentTime.getTime() - date.getTime();
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffSecs / 60);
    const diffHours = Math.floor(diffMins / 60);
    
    if (diffSecs < 10) {
      return 'Just now';
    } else if (diffSecs < 60) {
      return `${diffSecs}s ago`;
    } else if (diffMins < 60) {
      return `${diffMins}m ago`;
    } else if (diffHours < 24) {
      return `${diffHours}h ago`;
    } else {
      return date.toLocaleTimeString();
    }
  };

  const formatSprintDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getSprintDuration = (startDate?: string, endDate?: string) => {
    if (!startDate || !endDate) return null;
    
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    return `${diffDays} days`;
  };

  if (error) {
    return <div className="error-message">{error}</div>;
  }

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1>Baxter - DigiDash</h1>
        <div className="header-controls">
          <TeamSelector
            teams={teams}
            selectedTeam={selectedTeam}
            selectedBoard={selectedBoard}
            sprints={sprints}
            selectedSprint={selectedSprint}
            onTeamChange={setSelectedTeam}
            onBoardChange={setSelectedBoard}
            onSprintChange={setSelectedSprint}
          />
          <button
            className={`refresh-button ${refreshing ? 'refreshing' : ''}`}
            onClick={refreshData}
            disabled={refreshing || loading}
            title="Refresh board data"
          >
            <svg
              className="refresh-icon"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="23 4 23 10 17 10"></polyline>
              <polyline points="1 20 1 14 7 14"></polyline>
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
            </svg>
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </header>

      {loading && <div className="loading-spinner">Loading...</div>}
      
      {!loading && selectedBoard && (
        <div className="dashboard-content">
          <div className="dashboard-info">
            <span className="info-badge">
              Board: <strong>{selectedBoard.name}</strong>
            </span>
            {selectedSprint && (
              <span className="info-badge sprint-badge">
                <div className="sprint-info">
                  <div className="sprint-name-row">
                    <span>Sprint: <strong>{selectedSprint.name}</strong></span>
                    <span className={`sprint-state ${selectedSprint.state.toLowerCase()}`}>
                      {selectedSprint.state}
                    </span>
                  </div>
                  <div className="sprint-dates">
                    <svg 
                      width="12" 
                      height="12" 
                      viewBox="0 0 24 24" 
                      fill="none" 
                      stroke="currentColor" 
                      strokeWidth="2"
                    >
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                      <line x1="16" y1="2" x2="16" y2="6"></line>
                      <line x1="8" y1="2" x2="8" y2="6"></line>
                      <line x1="3" y1="10" x2="21" y2="10"></line>
                    </svg>
                    <span>
                      {formatSprintDate(selectedSprint.startDate)} - {formatSprintDate(selectedSprint.endDate)}
                    </span>
                    {getSprintDuration(selectedSprint.startDate, selectedSprint.endDate) && (
                      <span className="sprint-duration">
                        ({getSprintDuration(selectedSprint.startDate, selectedSprint.endDate)})
                      </span>
                    )}
                  </div>
                </div>
              </span>
            )}
            {lastRefreshed && (
              <span className="info-badge last-refreshed">
                <svg 
                  width="14" 
                  height="14" 
                  viewBox="0 0 24 24" 
                  fill="none" 
                  stroke="currentColor" 
                  strokeWidth="2"
                  style={{ marginRight: '4px' }}
                >
                  <circle cx="12" cy="12" r="10"></circle>
                  <polyline points="12 6 12 12 16 14"></polyline>
                </svg>
                Last updated: <strong>{formatLastRefreshed(lastRefreshed)}</strong>
              </span>
            )}
          </div>
          <KanbanBoard columns={columns} />
        </div>
      )}
    </div>
  );
};