import { calculateFootprint } from './calculator/calculate';
import { generateRecommendations } from './recommendations/recommend';
import { aggregateToBigQuery } from './bigquery/aggregate';
import { onUserDelete } from './auth/cleanup';

export {
  calculateFootprint,
  generateRecommendations,
  aggregateToBigQuery,
  onUserDelete
};
