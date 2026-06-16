import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

if (admin.apps.length === 0) {
  admin.initializeApp();
}

const db = admin.firestore();

export const onUserDelete = functions.auth.user().onDelete(async (user) => {
  const uid = user.uid;
  functions.logger.info(`Auth onDelete triggered for user ${uid}. Commencing data purge...`);

  try {
    // Delete entries subcollection
    const entriesSnapshot = await db.collection(`/users/${uid}/entries`).get();
    const batch = db.batch();
    
    entriesSnapshot.forEach(doc => {
      batch.delete(doc.ref);
    });

    // Delete recommendations subcollection
    const recsSnapshot = await db.collection(`/users/${uid}/recommendations`).get();
    recsSnapshot.forEach(doc => {
      batch.delete(doc.ref);
    });

    // Delete root user document
    const userDocRef = db.doc(`/users/${uid}`);
    batch.delete(userDocRef);

    // Commit deletions
    await batch.commit();

    functions.logger.info(`GDPR compliance: Successfully purged all Firestore data for deleted user ${uid}.`);
    return null;
  } catch (error) {
    functions.logger.error(`Error purging Firestore data for deleted user ${uid}:`, error);
    return null;
  }
});
