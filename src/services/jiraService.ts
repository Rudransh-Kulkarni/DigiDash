import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_PROXY_URL || 'http://localhost:3001';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface Board {
  id: number;
  name: string;
  type: string;
  self: string;
}

export interface Sprint {
  id: number;
  name: string;
  state: 'active' | 'closed' | 'future';
  startDate?: string;
  endDate?: string;
  completeDate?: string;
  goal?: string;
}

export interface Issue {
  id: string;
  key: string;
  fields: {
    summary: string;
    status: {
      name: string;
      statusCategory: {
        key: string;
      };
    };
    assignee?: {
      displayName: string;
      avatarUrls: {
        '48x48': string;
      };
    };
    priority?: {
      name: string;
    };
    issuetype: {
      name: string;
      iconUrl: string;
    };
    created: string;
    updated: string;
    customfield_10016?: number; // Story points
  };
}

export interface Team {
  id: string;
  name: string;
  boardId: number;
  sprints: Sprint[];
  members: TeamMember[];
}

export interface TeamMember {
  id: string;
  displayName: string;
  avatarUrl: string;
  email?: string;
}

export interface SprintMetrics {
  sprintId: number;
  sprintName: string;
  totalIssues: number;
  completedIssues: number;
  inProgressIssues: number;
  todoIssues: number;
  totalStoryPoints: number;
  completedStoryPoints: number;
  velocity: number;
  completionRate: number;
}

export interface TeamMetrics {
  teamId: string;
  teamName: string;
  sprints: SprintMetrics[];
  averageVelocity: number;
  averageCompletionRate: number;
}

export const jiraService = {
  async getBoards(): Promise<Board[]> {
    try {
      // First, try the Agile API
      const response = await api.get<{ values: Board[] }>('/rest/agile/1.0/board');
      return response.data.values || [];
    } catch (error: any) {
      if (error.response?.status === 404) {
        console.log('Agile API not available, trying alternative approach...');
        
        // Fallback: Get all projects and treat them as boards
        try {
          const projectsResponse = await api.get<any[]>('/rest/api/2/project');
          
          // Convert projects to board format
          return projectsResponse.data.map((project: any) => ({
            id: project.id,
            name: project.name,
            type: 'simple',
            self: project.self,
          }));
        } catch (projectError) {
          console.error('Error fetching projects:', projectError);
          throw projectError;
        }
      }
      console.error('Error fetching boards:', error);
      throw error;
    }
  },

  async getSprints(boardId: number): Promise<Sprint[]> {
    try {
      const response = await api.get<{ values: Sprint[] }>(
        `/rest/agile/1.0/board/${boardId}/sprint`
      );
      return response.data.values || [];
    } catch (error: any) {
      if (error.response?.status === 404) {
        console.log('Sprints API not available for board:', boardId);
        return [];
      }
      console.error('Error fetching sprints:', error);
      throw error;
    }
  },

  async getIssuesForSprint(boardId: number, sprintId: number): Promise<Issue[]> {
    try {
      const response = await api.get<{ issues: Issue[] }>(
        `/rest/agile/1.0/board/${boardId}/sprint/${sprintId}/issue`,
        {
          params: {
            maxResults: 100,
            fields: 'summary,status,assignee,priority,issuetype,created,updated,customfield_10016',
          },
        }
      );
      return response.data.issues || [];
    } catch (error: any) {
      if (error.response?.status === 404) {
        console.log('Sprint issues API not available, trying JQL search...');
        
        // Fallback to JQL search
        try {
          const jqlResponse = await api.get<{ issues: Issue[] }>(
            '/rest/api/2/search',
            {
              params: {
                jql: `sprint = ${sprintId}`,
                maxResults: 100,
                fields: 'summary,status,assignee,priority,issuetype,created,updated',
              },
            }
          );
          return jqlResponse.data.issues || [];
        } catch (jqlError) {
          console.error('JQL search failed:', jqlError);
          return [];
        }
      }
      console.error('Error fetching sprint issues:', error);
      throw error;
    }
  },

  async getIssuesForBoard(boardId: number): Promise<Issue[]> {
    try {
      const response = await api.get<{ issues: Issue[] }>(
        `/rest/agile/1.0/board/${boardId}/issue`,
        {
          params: {
            maxResults: 100,
            fields: 'summary,status,assignee,priority,issuetype,created,updated,customfield_10016',
          },
        }
      );
      return response.data.issues || [];
    } catch (error: any) {
      if (error.response?.status === 404) {
        console.log('Board issues API not available, trying project-based search...');
        
        // Fallback: Get issues by project
        try {
          const jqlResponse = await api.get<{ issues: Issue[] }>(
            '/rest/api/2/search',
            {
              params: {
                jql: `project = ${boardId}`,
                maxResults: 100,
                fields: 'summary,status,assignee,priority,issuetype,created,updated',
              },
            }
          );
          return jqlResponse.data.issues || [];
        } catch (jqlError) {
          console.error('Project search failed:', jqlError);
          return [];
        }
      }
      console.error('Error fetching board issues:', error);
      throw error;
    }
  },

  async getBoardMembers(boardId: number): Promise<TeamMember[]> {
    try {
      const issues = await this.getIssuesForBoard(boardId);
      
      const membersMap = new Map<string, TeamMember>();
      
      issues.forEach(issue => {
        if (issue.fields.assignee) {
          const assignee = issue.fields.assignee;
          if (!membersMap.has(assignee.displayName)) {
            membersMap.set(assignee.displayName, {
              id: assignee.displayName,
              displayName: assignee.displayName,
              avatarUrl: assignee.avatarUrls['48x48'],
            });
          }
        }
      });
      
      return Array.from(membersMap.values());
    } catch (error) {
      console.error('Error fetching board members:', error);
      return [];
    }
  },

  async getTeams(): Promise<Team[]> {
    try {
      const boards = await this.getBoards();
      
      const teams = await Promise.all(
        boards.map(async (board) => {
          const [sprints, members] = await Promise.all([
            this.getSprints(board.id),
            this.getBoardMembers(board.id),
          ]);
          
          return {
            id: board.id.toString(),
            name: board.name,
            boardId: board.id,
            sprints: sprints.filter(s => s.state === 'active' || s.state === 'closed'),
            members,
          };
        })
      );
      
      return teams;
    } catch (error) {
      console.error('Error fetching teams:', error);
      throw error;
    }
  },

  calculateSprintMetrics(issues: Issue[]): Omit<SprintMetrics, 'sprintId' | 'sprintName'> {
    const totalIssues = issues.length;
    const completedIssues = issues.filter(
      issue => issue.fields.status.statusCategory.key === 'done'
    ).length;
    const inProgressIssues = issues.filter(
      issue => issue.fields.status.statusCategory.key === 'indeterminate'
    ).length;
    const todoIssues = issues.filter(
      issue => issue.fields.status.statusCategory.key === 'new'
    ).length;

    const totalStoryPoints = issues.reduce(
      (sum, issue) => sum + (issue.fields.customfield_10016 || 0),
      0
    );
    const completedStoryPoints = issues
      .filter(issue => issue.fields.status.statusCategory.key === 'done')
      .reduce((sum, issue) => sum + (issue.fields.customfield_10016 || 0), 0);

    const velocity = completedStoryPoints;
    const completionRate = totalIssues > 0 ? (completedIssues / totalIssues) * 100 : 0;

    return {
      totalIssues,
      completedIssues,
      inProgressIssues,
      todoIssues,
      totalStoryPoints,
      completedStoryPoints,
      velocity,
      completionRate,
    };
  },

  async getTeamMetrics(teamId: string, sprintIds: number[]): Promise<TeamMetrics> {
    try {
      const team = (await this.getTeams()).find(t => t.id === teamId);
      if (!team) {
        throw new Error(`Team ${teamId} not found`);
      }

      const sprintMetrics = await Promise.all(
        sprintIds.map(async (sprintId) => {
          const sprint = team.sprints.find(s => s.id === sprintId);
          if (!sprint) {
            return null;
          }

          const issues = await this.getIssuesForSprint(team.boardId, sprintId);
          const metrics = this.calculateSprintMetrics(issues);

          return {
            sprintId,
            sprintName: sprint.name,
            ...metrics,
          };
        })
      );

      const validMetrics = sprintMetrics.filter((m): m is SprintMetrics => m !== null);

      const averageVelocity =
        validMetrics.length > 0
          ? validMetrics.reduce((sum, m) => sum + m.velocity, 0) / validMetrics.length
          : 0;

      const averageCompletionRate =
        validMetrics.length > 0
          ? validMetrics.reduce((sum, m) => sum + m.completionRate, 0) / validMetrics.length
          : 0;

      return {
        teamId,
        teamName: team.name,
        sprints: validMetrics,
        averageVelocity,
        averageCompletionRate,
      };
    } catch (error) {
      console.error('Error fetching team metrics:', error);
      throw error;
    }
  },

  async getAllTeamsMetrics(): Promise<TeamMetrics[]> {
    try {
      const teams = await this.getTeams();
      
      const metricsPromises = teams.map(async (team) => {
        const closedSprints = team.sprints
          .filter(s => s.state === 'closed')
          .slice(-5)
          .map(s => s.id);
        
        if (closedSprints.length === 0) {
          return {
            teamId: team.id,
            teamName: team.name,
            sprints: [],
            averageVelocity: 0,
            averageCompletionRate: 0,
          };
        }
        
        return this.getTeamMetrics(team.id, closedSprints);
      });
      
      return Promise.all(metricsPromises);
    } catch (error) {
      console.error('Error fetching all teams metrics:', error);
      throw error;
    }
  },
};