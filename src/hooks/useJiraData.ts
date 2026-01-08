import { useState, useEffect, useCallback, useRef } from 'react';
import { jiraService } from '../services/jiraService';
import { JiraTicket, Team, Board, KanbanColumn, ColumnStatus, Sprint } from '../types/jira.types';

export const useJiraData = () => {
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
  const [selectedBoard, setSelectedBoard] = useState<Board | null>(null);
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [selectedSprint, setSelectedSprint] = useState<Sprint | null>(null);
  const [columns, setColumns] = useState<KanbanColumn[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const [sprintsLoaded, setSprintsLoaded] = useState(false);

  const initializeColumns = (): KanbanColumn[] => [
    { id: 'to-do', title: 'To Do', tickets: [] },
    { id: 'inprogress', title: 'In Progress', tickets: [] },
        { id: 'review', title: 'Review', tickets: [] },
    { id: 'blocked', title: 'Blocked', tickets: [] },
    { id: 'done', title: 'Done', tickets: [] },
  ];

  const extractTicketNumber = (ticketKey: string): number => {
    // Extract the numeric part from ticket key (e.g., "PEER-871" -> 871)
    const match = ticketKey.match(/\d+$/);
    return match ? parseInt(match[0], 10) : 0;
  };

  const sortTickets = (tickets: JiraTicket[]): JiraTicket[] => {
    return [...tickets].sort((a, b) => {
      const numA = extractTicketNumber(a.key);
      const numB = extractTicketNumber(b.key);
      return numA - numB; // Ascending order
    });
  };

  const organizeTicketsIntoColumns = (tickets: JiraTicket[]): KanbanColumn[] => {
    const newColumns = initializeColumns();
    
    tickets.forEach(story => {
      // If story has children with different statuses, place it in multiple columns
      if (story.childStatuses && story.childStatuses.length > 0) {
        // Place story in each column where its children/subtasks exist
        story.childStatuses.forEach(status => {
          const column = newColumns.find(col => col.id === status);
          if (column) {
            // Create a copy of the story for each column to avoid reference issues
            const storyCopy = { ...story };
            column.tickets.push(storyCopy);
          }
        });
      } else {
        // Story has no children, place it based on its own status
        const column = newColumns.find(col => col.id === story.status);
        if (column) {
          column.tickets.push(story);
        }
      }
    });

    // Sort tickets in each column by ticket number and remove duplicates
    newColumns.forEach(column => {
      // Remove duplicate stories (same key) - keep first occurrence
      const seen = new Set<string>();
      column.tickets = column.tickets.filter(ticket => {
        if (seen.has(ticket.key)) {
          return false;
        }
        seen.add(ticket.key);
        return true;
      });
      
      column.tickets = sortTickets(column.tickets);
    });

    return newColumns;
  };

  const fetchBoardData = useCallback(async (boardId: string, sprintId?: string, isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      
      console.log('Fetching board data - Board:', boardId, 'Sprint:', sprintId);
      const tickets = await jiraService.getBoardIssues(boardId, sprintId);
      console.log('Fetched tickets count:', tickets.length);
      const organizedColumns = organizeTicketsIntoColumns(tickets);
      setColumns(organizedColumns);
      setLastRefreshed(new Date());
      setError(null);
    } catch (err) {
      setError('Failed to fetch board data');
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const fetchSprintsAndData = useCallback(async (boardId: string) => {
    try {
      console.log('Fetching sprints for board:', boardId);
      const sprintsData = await jiraService.getSprints(boardId);
      setSprints(sprintsData);
      
      // Auto-select active sprint if available
      const activeSprint = sprintsData.find(s => s.state.toLowerCase() === 'active');
      const sprintToSelect = activeSprint || (sprintsData.length > 0 ? sprintsData[0] : null);
      
      console.log('Auto-selected sprint:', sprintToSelect?.name, sprintToSelect?.id);
      setSelectedSprint(sprintToSelect);
      setSprintsLoaded(true);
      
      // Fetch data with the selected sprint immediately
      if (sprintToSelect) {
        await fetchBoardData(boardId, sprintToSelect.id);
      } else {
        await fetchBoardData(boardId);
      }
    } catch (err) {
      console.error('Failed to fetch sprints:', err);
      setSprints([]);
      setSelectedSprint(null);
      setSprintsLoaded(true);
      // Still fetch board data even if sprints fail
      await fetchBoardData(boardId);
    }
  }, [fetchBoardData]);

  const refreshData = useCallback(() => {
    if (selectedBoard && !refreshing) {
      const sprintId = selectedSprint?.id;
      console.log('Manual refresh - Sprint:', sprintId, selectedSprint?.name);
      fetchBoardData(selectedBoard.id, sprintId, true);
    }
  }, [selectedBoard, selectedSprint, refreshing, fetchBoardData]);

  useEffect(() => {
    const loadTeams = async () => {
      try {
        const teamsData = await jiraService.getTeams();
        setTeams(teamsData);
        
        if (teamsData.length > 0) {
          setSelectedTeam(teamsData[0]);
          if (teamsData[0].boards.length > 0) {
            setSelectedBoard(teamsData[0].boards[0]);
          }
        }
      } catch (err) {
        setError('Failed to load teams');
        console.error(err);
      }
    };

    loadTeams();
  }, []);

  // Fetch sprints and initial data when board changes
  useEffect(() => {
    if (selectedBoard) {
      console.log('Board changed to:', selectedBoard.name);
      setSprintsLoaded(false);
      setSelectedSprint(null);
      fetchSprintsAndData(selectedBoard.id);
    }
  }, [selectedBoard, fetchSprintsAndData]);

  // Only fetch data when sprint changes manually (not on initial load)
  useEffect(() => {
    if (selectedBoard && sprintsLoaded && selectedSprint !== undefined) {
      const sprintId = selectedSprint?.id;
      console.log('Sprint changed manually - Fetching data for sprint:', sprintId);
      fetchBoardData(selectedBoard.id, sprintId);
    }
  }, [selectedSprint]); // Only depend on selectedSprint

  return {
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
  };
};