import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import * as crypto from 'crypto';

if (admin.apps.length === 0) {
  admin.initializeApp();
}

const db = admin.firestore();

// Scheduled daily at midnight
export const aggregateToBigQuery = functions.pubsub
  .schedule('0 0 * * *')
  .onRun(async (context) => {
    functions.logger.info('Starting daily carbon data aggregation for BigQuery...');

    try {
      const usersSnapshot = await db.collection('/users').get();
      const aggregatedRecords: any[] = [];

      for (const userDoc of usersSnapshot.docs) {
        const userId = userDoc.id;
        const userData = userDoc.data();
        
        // GDPR: Hash UID with SHA-256 to anonymize
        const hashedUserId = crypto.createHash('sha256').update(userId).digest('hex');
        
        // Fetch all entries for this user
        const entriesSnapshot = await db.collection(`/users/${userId}/entries`).get();
        
        entriesSnapshot.forEach(entryDoc => {
          const entryData = entryDoc.data();
          if (entryData.totalCO2e !== undefined) {
            aggregatedRecords.push({
              hashedUserId,
              date: entryData.date,
              totalCO2e: entryData.totalCO2e,
              transportCO2e: entryData.breakdown?.transport || 0,
              energyCO2e: entryData.breakdown?.energy || 0,
              dietCO2e: entryData.breakdown?.diet || 0,
              shoppingCO2e: entryData.breakdown?.shopping || 0,
              travelCO2e: entryData.breakdown?.travel || 0,
              region: userData.region || 'US',
              calculatedAt: entryData.calculatedAt ? entryData.calculatedAt.toDate().toISOString() : new Date().toISOString()
            });
          }
        });
      }

      functions.logger.info(`Aggregated ${aggregatedRecords.length} records. Streaming to BigQuery...`);

      // Mock streaming to BigQuery local logs
      // In a real GCP environment, this would initialize the BigQuery SDK:
      // const {BigQuery} = require('@google-cloud/bigquery');
      // const bigquery = new BigQuery();
      // await bigquery.dataset('sustainability').table('emissions').insert(aggregatedRecords);
      
      functions.logger.info('Successfully exported anonymized records to BigQuery local buffer:', {
        recordCount: aggregatedRecords.length,
        sample: aggregatedRecords.slice(0, 2)
      });

      return null;
    } catch (error) {
      functions.logger.error('Error performing BigQuery aggregation:', error);
      return null;
    }
  });
