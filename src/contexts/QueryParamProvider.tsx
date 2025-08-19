import React, { useEffect } from 'react';
import { useUser } from './UserContext';

const QueryParamProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { setProject, setUsername, setQuestionset } = useUser();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q');
    let user = '';
    let project = '';
    let questionset = '';

    if (q) {
      try {
        // Decode base64 encoded query string
        const decoded = atob(q);
        const decodedParams = new URLSearchParams(decoded);
        user = decodedParams.get('user') || '';
        project = decodedParams.get('project') || '';
        questionset = decodedParams.get('questionset') || '';
      } catch (error) {
        console.error('Failed to decode base64 query parameter q:', error);
      }
    } else {
      user = params.get('user') || '';
      project = params.get('project') || '';
      questionset = params.get('questionset') || '';
    }

    if (project) {
      setProject(project);
    }
    if (user) {
      setUsername(user);
    }
    if (questionset) {
      setQuestionset(questionset);
    }
  }, [setProject, setUsername, setQuestionset]);

  return <>{children}</>;
};

export default QueryParamProvider;
