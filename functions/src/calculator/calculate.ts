import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import { CarbonEntrySchema } from '../schemas';

// Initialize firebase admin if not done
if (admin.apps.length === 0) {
  admin.initializeApp();
}

const db = admin.firestore();

export const calculateFootprint = functions.firestore
  .document('/users/{userId}/entries/{entryId}')
  .onWrite(async (change, context) => {
    const { userId, entryId } = context.params;

    // If document is deleted, do nothing
    if (!change.after.exists) {
      return null;
    }

    const data = change.after.data();

    // Avoid infinite trigger loop
    if (data && data.calculatedAt && data.totalCO2e !== undefined) {
      return null;
    }

    try {
      // Validate inputs using Zod schema
      const entry = CarbonEntrySchema.parse(data);

      // 1. Transport CO2e (monthly estimates in kg)
      let transportCO2e = 0;
      const miles = entry.transport.milesDriven;
      if (entry.transport.carType === 'gas') {
        transportCO2e += miles * 0.404; // US EPA standard
      } else if (entry.transport.carType === 'hybrid') {
        transportCO2e += miles * 0.200;
      } else if (entry.transport.carType === 'electric') {
        transportCO2e += miles * 0.080; // dependent on grid mix
      }
      transportCO2e += entry.transport.publicTransportHours * 0.098; // 98g per passenger km/hour estimate

      // 2. Energy CO2e (monthly estimates in kg)
      let energyCO2e = 0;
      const gridElectricity = entry.energy.electricityKwh * (1 - entry.energy.renewablePercent / 100);
      energyCO2e += gridElectricity * 0.380; // 380g per kWh
      energyCO2e += entry.energy.gasTherm * 5.3; // 5.3kg per therm natural gas

      // 3. Diet CO2e (monthly estimates in kg)
      let dietCO2e = 250; // default average
      if (entry.diet.dietType === 'vegan') {
        dietCO2e = 120;
      } else if (entry.diet.dietType === 'vegetarian') {
        dietCO2e = 150;
      } else if (entry.diet.dietType === 'meat-heavy') {
        dietCO2e = 400;
      }

      // 4. Shopping CO2e (monthly estimates in kg)
      let shoppingCO2e = 150; // default average
      if (entry.shopping.categoryType === 'minimal') {
        shoppingCO2e = 50 + entry.shopping.monthlySpend * 0.1;
      } else if (entry.shopping.categoryType === 'heavy') {
        shoppingCO2e = 300 + entry.shopping.monthlySpend * 0.3;
      } else {
        shoppingCO2e = 150 + entry.shopping.monthlySpend * 0.2;
      }

      // 5. Travel CO2e (monthly estimates in kg)
      const travelCO2e = entry.travel.flightHours * 90; // 90kg per hour flying

      // Sum it all up
      const totalCO2e = transportCO2e + energyCO2e + dietCO2e + shoppingCO2e + travelCO2e;

      // Update the document with calculated values
      const calculatedAt = admin.firestore.FieldValue.serverTimestamp();
      await db.doc(`/users/${userId}/entries/${entryId}`).update({
        totalCO2e: Math.round(totalCO2e * 100) / 100, // round to 2 decimals
        calculatedAt,
        breakdown: {
          transport: Math.round(transportCO2e * 100) / 100,
          energy: Math.round(energyCO2e * 100) / 100,
          diet: Math.round(dietCO2e * 100) / 100,
          shopping: Math.round(shoppingCO2e * 100) / 100,
          travel: Math.round(travelCO2e * 100) / 100
        }
      });

      // Update the user's aggregated totals or stats in user doc
      // Fetch last 12 entries to update user's overall average
      const entriesSnapshot = await db.collection(`/users/${userId}/entries`)
        .orderBy('date', 'desc')
        .limit(12)
        .get();

      let sum = 0;
      let count = 0;
      entriesSnapshot.forEach(doc => {
        const d = doc.data();
        if (doc.id !== entryId && d.totalCO2e !== undefined) {
          sum += d.totalCO2e;
          count++;
        }
      });
      // Add current one
      sum += totalCO2e;
      count++;

      const averageCO2e = sum / count;

      await db.doc(`/users/${userId}`).set({
        lastActive: calculatedAt,
        averageCO2e: Math.round(averageCO2e * 100) / 100
      }, { merge: true });

      functions.logger.info(`Successfully calculated footprint for user ${userId}, entry ${entryId}. Total CO2e: ${totalCO2e}`);
      return null;
    } catch (error) {
      functions.logger.error(`Error calculating carbon footprint for user ${userId}, entry ${entryId}`, error);
      return null;
    }
  });
