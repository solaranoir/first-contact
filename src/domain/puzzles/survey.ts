import { SURVEY_POST_IDS, type SurveyPostId } from '../worldRules.ts';

export interface SurveyEvaluation {
  sampledPosts: SurveyPostId[];
  sampledCount: number;
  totalRequired: number;
  allSampled: boolean;
  remainingPosts: SurveyPostId[];
  statusText: string;
}

export function evaluateSurvey(sampledPostIds: readonly string[]): SurveyEvaluation {
  const uniqueValid = SURVEY_POST_IDS.filter((id) => sampledPostIds.includes(id));
  const remainingPosts = SURVEY_POST_IDS.filter((id) => !uniqueValid.includes(id));
  const allSampled = uniqueValid.length === SURVEY_POST_IDS.length;

  const statusText = allSampled
    ? 'All three canyon survey posts sampled — bearing converged on Redshift Observatory to the northeast.'
    : `Sampled ${uniqueValid.length} of ${SURVEY_POST_IDS.length} canyon survey posts.`;

  return {
    sampledPosts: uniqueValid,
    sampledCount: uniqueValid.length,
    totalRequired: SURVEY_POST_IDS.length,
    allSampled,
    remainingPosts,
    statusText,
  };
}
