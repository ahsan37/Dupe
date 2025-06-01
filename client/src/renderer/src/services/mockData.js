// Mock data and services for testing without Supabase backend
/* eslint-disable no-unused-vars */

// Function to get current user ID (will be injected from real auth)
let getCurrentUserId = () => 'user-123'; // fallback
export const setCurrentUserId = (userId) => {
  getCurrentUserId = () => userId;
};

// Mock user data (this should match your real user structure)
export const mockUser = {
  id: 'user-123',
  email: 'user@example.com',
  name: 'John Doe'
};

// Mock knowledge bases data - using function to get dynamic user ID
export const getMockKnowledgeBases = () => {
  const currentUserId = getCurrentUserId();
  return [
    // User's own KBs
    {
      id: 'kb-1',
      name: 'Project Alpha Documentation',
      description: 'Comprehensive documentation for Project Alpha including meeting notes, technical specs, and team communications.',
      visibility: 'private',
      source_type: 'files',
      owner_id: currentUserId,
      owner_name: 'You',
      owner_email: 'you@company.com',
      tags: ['project-alpha', 'documentation', 'technical'],
      group_members: [],
      created_at: '2024-01-15T10:30:00Z',
      updated_at: '2024-01-20T14:45:00Z'
    },
    {
      id: 'kb-2',
      name: 'My Client Email Archive',
      description: 'Important email conversations with clients and stakeholders.',
      visibility: 'private',
      source_type: 'email',
      owner_id: currentUserId,
      owner_name: 'You',
      owner_email: 'you@company.com',
      tags: ['client-communication', 'emails'],
      group_members: [],
      created_at: '2024-01-08T11:00:00Z',
      updated_at: '2024-01-21T13:30:00Z'
    },
    {
      id: 'kb-3',
      name: 'Personal Meeting Notes',
      description: 'Collection of my weekly meeting notes and action items.',
      visibility: 'private',
      source_type: 'notes',
      owner_id: currentUserId,
      owner_name: 'You',
      owner_email: 'you@company.com',
      tags: ['meetings', 'notes', 'action-items'],
      group_members: [],
      created_at: '2024-01-03T16:45:00Z',
      updated_at: '2024-01-23T09:10:00Z'
    },

    // KBs shared with user (owned by others)
    {
      id: 'kb-4',
      name: 'Sarah\'s Design System',
      description: 'Comprehensive design system documentation and component library from our design team lead.',
      visibility: 'group',
      source_type: 'files',
      owner_id: 'user-sarah-456',
      owner_name: 'Sarah Chen',
      owner_email: 'sarah.chen@company.com',
      tags: ['design', 'components', 'guidelines'],
      group_members: [currentUserId, 'alice@company.com', 'bob@company.com'],
      created_at: '2024-01-12T12:00:00Z',
      updated_at: '2024-01-24T08:30:00Z'
    },
    {
      id: 'kb-5',
      name: 'Alex\'s Engineering Notes',
      description: 'Technical architecture decisions and engineering best practices from our senior engineer.',
      visibility: 'group',
      source_type: 'notes',
      owner_id: 'user-alex-789',
      owner_name: 'Alex Rodriguez',
      owner_email: 'alex.rodriguez@company.com',
      tags: ['engineering', 'architecture', 'best-practices'],
      group_members: [currentUserId, 'dev-team@company.com'],
      created_at: '2024-01-05T14:20:00Z',
      updated_at: '2024-01-22T16:45:00Z'
    },
    {
      id: 'kb-6',
      name: 'Maria\'s Client Research',
      description: 'User research findings and customer insights gathered by our UX researcher.',
      visibility: 'group',
      source_type: 'files',
      owner_id: 'user-maria-321',
      owner_name: 'Maria Santos',
      owner_email: 'maria.santos@company.com',
      tags: ['research', 'users', 'insights'],
      group_members: [currentUserId, 'product-team@company.com'],
      created_at: '2024-01-18T10:15:00Z',
      updated_at: '2024-01-25T14:20:00Z'
    },

    // Public/org-wide KBs
    {
      id: 'kb-7',
      name: 'Company Handbook',
      description: 'Official company policies, procedures, and general information for all employees.',
      visibility: 'public',
      source_type: 'text',
      owner_id: 'user-hr-admin',
      owner_name: 'HR Team',
      owner_email: 'hr@company.com',
      tags: ['handbook', 'policies', 'hr', 'onboarding'],
      group_members: [],
      created_at: '2024-01-01T09:00:00Z',
      updated_at: '2024-01-25T17:15:00Z'
    },
    {
      id: 'kb-8',
      name: 'API Documentation',
      description: 'Public documentation for our API that developers and partners can access.',
      visibility: 'public',
      source_type: 'text',
      owner_id: 'user-dev-lead',
      owner_name: 'Development Team',
      owner_email: 'dev-team@company.com',
      tags: ['api', 'documentation', 'public', 'developers'],
      group_members: [],
      created_at: '2024-01-10T11:30:00Z',
      updated_at: '2024-01-24T09:45:00Z'
    }
  ];
};

// Mock documents data
export const mockDocuments = {
  'kb-1': [
    {
      id: 'doc-1',
      kb_id: 'kb-1',
      title: 'Project Alpha Requirements',
      file_name: 'alpha-requirements.pdf',
      file_path: 'kb-1/alpha-requirements.pdf',
      file_size: 2456789,
      content_type: 'application/pdf',
      created_at: '2024-01-15T10:30:00Z'
    },
    {
      id: 'doc-2',
      kb_id: 'kb-1',
      title: 'Technical Architecture',
      file_name: 'tech-architecture.docx',
      file_path: 'kb-1/tech-architecture.docx',
      file_size: 1234567,
      content_type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      created_at: '2024-01-16T14:20:00Z'
    },
    {
      id: 'doc-3',
      kb_id: 'kb-1',
      title: 'Meeting Notes - Jan 18',
      content: 'Discussed project timeline and resource allocation...',
      content_type: 'text/plain',
      created_at: '2024-01-18T15:30:00Z'
    }
  ],
  'kb-2': [
    {
      id: 'doc-4',
      kb_id: 'kb-2',
      title: 'Client ABC Email Thread',
      content: 'Email conversation with Client ABC regarding project requirements...',
      content_type: 'text/plain',
      created_at: '2024-01-08T11:00:00Z'
    },
    {
      id: 'doc-5',
      kb_id: 'kb-2',
      title: 'Follow-up with Client XYZ',
      content: 'Important follow-up discussion about timeline adjustments...',
      content_type: 'text/plain',
      created_at: '2024-01-15T14:30:00Z'
    }
  ],
  'kb-3': [
    {
      id: 'doc-6',
      kb_id: 'kb-3',
      title: 'Weekly Standup - Week 1',
      file_name: 'week1-standup.md',
      file_path: 'kb-3/week1-standup.md',
      file_size: 15678,
      content_type: 'text/markdown',
      created_at: '2024-01-03T16:45:00Z'
    },
    {
      id: 'doc-7',
      kb_id: 'kb-3',
      title: 'Sprint Planning Notes',
      content: 'Sprint planning decisions and action items...',
      content_type: 'text/plain',
      created_at: '2024-01-10T10:00:00Z'
    }
  ],
  'kb-4': [
    {
      id: 'doc-8',
      kb_id: 'kb-4',
      title: 'Design System Components',
      file_name: 'components-guide.pdf',
      file_path: 'kb-4/components-guide.pdf',
      file_size: 3456789,
      content_type: 'application/pdf',
      created_at: '2024-01-12T12:00:00Z'
    },
    {
      id: 'doc-9',
      kb_id: 'kb-4',
      title: 'Color Palette Guidelines',
      content: 'Official color palette and usage guidelines...',
      content_type: 'text/plain',
      created_at: '2024-01-15T09:30:00Z'
    }
  ],
  'kb-5': [
    {
      id: 'doc-10',
      kb_id: 'kb-5',
      title: 'Architecture Decision Records',
      content: 'Key architectural decisions and their rationale...',
      content_type: 'text/plain',
      created_at: '2024-01-05T14:20:00Z'
    },
    {
      id: 'doc-11',
      kb_id: 'kb-5',
      title: 'Code Review Best Practices',
      file_name: 'code-review-guide.md',
      file_path: 'kb-5/code-review-guide.md',
      file_size: 25678,
      content_type: 'text/markdown',
      created_at: '2024-01-18T11:15:00Z'
    }
  ],
  'kb-6': [
    {
      id: 'doc-12',
      kb_id: 'kb-6',
      title: 'User Interview Findings',
      file_name: 'user-interviews-q1.pdf',
      file_path: 'kb-6/user-interviews-q1.pdf',
      file_size: 4567890,
      content_type: 'application/pdf',
      created_at: '2024-01-18T10:15:00Z'
    },
    {
      id: 'doc-13',
      kb_id: 'kb-6',
      title: 'Customer Persona Analysis',
      content: 'Detailed analysis of our customer personas and behaviors...',
      content_type: 'text/plain',
      created_at: '2024-01-22T13:45:00Z'
    }
  ],
  'kb-7': [
    {
      id: 'doc-14',
      kb_id: 'kb-7',
      title: 'Employee Handbook',
      content: 'Complete employee handbook with policies and procedures...',
      content_type: 'text/plain',
      created_at: '2024-01-01T09:00:00Z'
    },
    {
      id: 'doc-15',
      kb_id: 'kb-7',
      title: 'Code of Conduct',
      content: 'Company code of conduct and ethical guidelines...',
      content_type: 'text/plain',
      created_at: '2024-01-01T09:30:00Z'
    }
  ],
  'kb-8': [
    {
      id: 'doc-16',
      kb_id: 'kb-8',
      title: 'API Reference Guide',
      content: 'Complete API reference documentation with examples...',
      content_type: 'text/plain',
      created_at: '2024-01-10T11:30:00Z'
    },
    {
      id: 'doc-17',
      kb_id: 'kb-8',
      title: 'Getting Started Tutorial',
      content: 'Step-by-step tutorial for developers to get started...',
      content_type: 'text/plain',
      created_at: '2024-01-15T16:00:00Z'
    }
  ]
};

// In-memory storage for new knowledge bases (simulates database)
let inMemoryKBs = [...getMockKnowledgeBases()];
let inMemoryDocs = { ...mockDocuments };

// Function to refresh mock data with current user
export const refreshMockData = () => {
  inMemoryKBs = [...getMockKnowledgeBases()];
};

// Helper function to generate IDs
const generateId = () => `kb-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
const generateDocId = () => `doc-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

// Mock Supabase client
export const mockSupabase = {
  from: (table) => {
    const tableOperations = {
      // Knowledge bases operations
      knowledge_bases: {
        select: (_columns = '*') => ({
          eq: (column, value) => ({
            single: () => ({
              then: (callback) => {
                const kb = inMemoryKBs.find(kb => kb[column] === value);
                if (kb) {
                  return callback({ data: kb, error: null });
                } else {
                  return callback({ data: null, error: { message: 'Knowledge base not found' } });
                }
              }
            }),
            order: (column, options = {}) => ({
              then: (callback) => {
                let filteredKBs = inMemoryKBs;
                
                // Simple filtering for owner or group member
                if (column === 'created_at') {
                  const sorted = [...filteredKBs].sort((a, b) => {
                    if (options.ascending) {
                      return new Date(a.created_at) - new Date(b.created_at);
                    }
                    return new Date(b.created_at) - new Date(a.created_at);
                  });
                  return callback({ data: sorted, error: null });
                }
                return callback({ data: filteredKBs, error: null });
              }
            })
          }),
          or: (_condition) => ({
            order: (column, options = {}) => ({
              then: (callback) => {
                // For demo purposes, return all KBs
                const sorted = [...inMemoryKBs].sort((a, b) => {
                  if (options.ascending) {
                    return new Date(a.created_at) - new Date(b.created_at);
                  }
                  return new Date(b.created_at) - new Date(a.created_at);
                });
                return callback({ data: sorted, error: null });
              }
            })
          }),
          then: (callback) => {
            return callback({ data: inMemoryKBs, error: null });
          }
        }),
        insert: (data) => ({
          select: () => ({
            single: () => ({
              then: (callback) => {
                const newKB = {
                  ...data,
                  id: generateId(),
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString()
                };
                inMemoryKBs.push(newKB);
                inMemoryDocs[newKB.id] = [];
                return callback({ data: newKB, error: null });
              }
            })
          })
        }),
        delete: () => ({
          eq: (column, value) => ({
            then: (callback) => {
              const index = inMemoryKBs.findIndex(kb => kb[column] === value);
              if (index !== -1) {
                const deletedKB = inMemoryKBs.splice(index, 1)[0];
                delete inMemoryDocs[deletedKB.id];
                return callback({ data: null, error: null });
              }
              return callback({ data: null, error: { message: 'Knowledge base not found' } });
            }
          })
        })
      },

      // Documents operations
      kb_documents: {
        select: (_columns = '*') => ({
          eq: (column, value) => ({
            order: (orderColumn, options = {}) => ({
              then: (callback) => {
                const docs = inMemoryDocs[value] || [];
                const sorted = [...docs].sort((a, b) => {
                  if (options.ascending) {
                    return new Date(a.created_at) - new Date(b.created_at);
                  }
                  return new Date(b.created_at) - new Date(a.created_at);
                });
                return callback({ data: sorted, error: null });
              }
            }),
            then: (callback) => {
              const docs = inMemoryDocs[value] || [];
              return callback({ data: docs, error: null });
            }
          })
        }),
        insert: (data) => ({
          then: (callback) => {
            const newDoc = {
              ...data,
              id: generateDocId(),
              created_at: new Date().toISOString()
            };
            
            if (!inMemoryDocs[data.kb_id]) {
              inMemoryDocs[data.kb_id] = [];
            }
            inMemoryDocs[data.kb_id].push(newDoc);
            
            return callback({ data: newDoc, error: null });
          }
        })
      }
    };

    return tableOperations[table] || {
      select: () => ({ then: (cb) => cb({ data: [], error: null }) }),
      insert: () => ({ then: (cb) => cb({ data: null, error: null }) }),
      delete: () => ({ then: (cb) => cb({ data: null, error: null }) })
    };
  },

  // Mock storage operations
  storage: {
    from: (bucket) => ({
      upload: (path, file) => ({
        then: (callback) => {
          // Simulate successful upload
          setTimeout(() => {
            callback({ data: { path }, error: null });
          }, 1000);
          return { then: callback };
        }
      })
    })
  }
};

// Utility function to get knowledge base with document count
export const getKBsWithDocCount = () => {
  return inMemoryKBs.map(kb => ({
    ...kb,
    kb_documents: [{ count: (inMemoryDocs[kb.id] || []).length }]
  }));
}; 