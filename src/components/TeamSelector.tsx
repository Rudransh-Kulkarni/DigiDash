import React from 'react';
import { Team, Board, Sprint } from '../types/jira.types';
import './TeamSelector.css';

interface TeamSelectorProps {
  teams: Team[];
  selectedTeam: Team | null;
  selectedBoard: Board | null;
  sprints: Sprint[];
  selectedSprint: Sprint | null;
  onTeamChange: (team: Team) => void;
  onBoardChange: (board: Board) => void;
  onSprintChange: (sprint: Sprint | null) => void;
}

export const TeamSelector: React.FC<TeamSelectorProps> = ({
  teams,
  selectedTeam,
  selectedBoard,
  sprints,
  selectedSprint,
  onTeamChange,
  onBoardChange,
  onSprintChange,
}) => {
  const getSprintLabel = (sprint: Sprint) => {
    const stateEmoji = {
      active: '🟢',
      future: '🔵',
      closed: '⚫',
    };
    const emoji = stateEmoji[sprint.state.toLowerCase() as keyof typeof stateEmoji] || '';
    return `${emoji} ${sprint.name}`;
  };

  return (
    <div className="team-selector">
      <div className="selector-group">
        <label htmlFor="team-select">Team:</label>
        <select
          id="team-select"
          value={selectedTeam?.id || ''}
          onChange={(e) => {
            const team = teams.find(t => t.id === e.target.value);
            if (team) {
              onTeamChange(team);
              if (team.boards.length > 0) {
                onBoardChange(team.boards[0]);
              }
            }
          }}
        >
          {teams.map(team => (
            <option key={team.id} value={team.id}>
              {team.name}
            </option>
          ))}
        </select>
      </div>

      {selectedTeam && selectedTeam.boards.length > 0 && (
        <div className="selector-group">
          <label htmlFor="board-select">Board:</label>
          <select
            id="board-select"
            value={selectedBoard?.id || ''}
            onChange={(e) => {
              const board = selectedTeam.boards.find(b => b.id === e.target.value);
              if (board) onBoardChange(board);
            }}
          >
            {selectedTeam.boards.map(board => (
              <option key={board.id} value={board.id}>
                {board.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {sprints.length > 0 && (
        <div className="selector-group">
          <label htmlFor="sprint-select">Sprint:</label>
          <select
            id="sprint-select"
            value={selectedSprint?.id || 'all'}
            onChange={(e) => {
              if (e.target.value === 'all') {
                onSprintChange(null);
              } else {
                const sprint = sprints.find(s => s.id === e.target.value);
                if (sprint) onSprintChange(sprint);
              }
            }}
          >
            <option value="all">All Sprints</option>
            {sprints.map(sprint => (
              <option key={sprint.id} value={sprint.id}>
                {getSprintLabel(sprint)}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
};