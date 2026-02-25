import express from "express";
import type { Request, Response } from "express";
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const app = express();
app.use(express.json());
app.get("/", (req, res) => {
  res.send("Hello World");
});

app.post('/identify', async (req: Request, res: Response) => {
  try {
    const { email, phoneNumber } = req.body;
    
    // Ensure at least one piece of data is provided
    if (!email && !phoneNumber) {
      return res.status(400).json({ error: 'Email or phone number is required.' });
    }

    const strEmail = email ? String(email) : null;
    const strPhone = phoneNumber ? String(phoneNumber) : null;

    // STEP 1: Find all contacts matching either the email or phone
    const matchConditions = [];
    if (strEmail) {
      matchConditions.push({ email: strEmail });
    }
    if (strPhone) {
      matchConditions.push({ phoneNumber: strPhone });
    }

    const matchingContacts = await prisma.contact.findMany({
      where: {
        OR: matchConditions
      }
    });

    // STEP 2: Case 1 - No matches at all. Create a new primary contact.
    if (matchingContacts.length === 0) {
      const newContact = await prisma.contact.create({
        data: {
          email: strEmail,
          phoneNumber: strPhone,
          linkPrecedence: 'primary'
        }
      });

      return res.status(200).json({
        contact: {
          primaryContactId: newContact.id,
          emails: newContact.email ? [newContact.email] : [],
          phoneNumbers: newContact.phoneNumber ? [newContact.phoneNumber] : [],
          secondaryContactIds: []
        }
      });
    }

    // STEP 3: Find the entire cluster(s) of related identities
    // Extract all primary IDs (if a contact is secondary, its primary is linkedId)
    const primaryIds = new Set(matchingContacts.map(c => c.linkedId || c.id));
    
    // Fetch every contact belonging to these trees
    let allRelatedContacts = await prisma.contact.findMany({
      where: {
        OR: [
          { id: { in: Array.from(primaryIds) } },
          { linkedId: { in: Array.from(primaryIds) } }
        ]
      },
      orderBy: { createdAt: 'asc' } // The oldest contact naturally bubbles to the top
    });

    // STEP 4: Determine the absolute primary contact
    if (allRelatedContacts.length === 0) {
      return res.status(500).json({ error: 'Unable to resolve related contacts.' });
    }

    const primaryContact = allRelatedContacts[0];
    
    if (!primaryContact) {
      return res.status(500).json({ error: 'Unable to resolve primary contact.' });
    }

    // Find if there are other primary contacts that now need to be demoted
    const otherPrimaries = allRelatedContacts.filter(c => c.id !== primaryContact.id && c.linkPrecedence === 'primary');

    // STEP 5: Consolidate / Demote newer primary contacts
    if (otherPrimaries.length > 0) {
      const otherPrimaryIds = otherPrimaries.map(c => c.id);
      
      // Update demoted primaries
      await prisma.contact.updateMany({
        where: { id: { in: otherPrimaryIds } },
        data: { linkPrecedence: 'secondary', linkedId: primaryContact.id }
      });

      // Reroute their secondaries to the absolute primary
      await prisma.contact.updateMany({
        where: { linkedId: { in: otherPrimaryIds } },
        data: { linkedId: primaryContact.id }
      });

      // Update our in-memory array to reflect these database changes
      allRelatedContacts = allRelatedContacts.map(c => {
        if (otherPrimaryIds.includes(c.id) || otherPrimaryIds.includes(c.linkedId as number)) {
          return { ...c, linkPrecedence: 'secondary', linkedId: primaryContact.id };
        }
        return c;
      });
    }

    // STEP 6: Check if the incoming request brings brand new information to the cluster
    const isEmailNew = strEmail && !allRelatedContacts.some(c => c.email === strEmail);
    const isPhoneNew = strPhone && !allRelatedContacts.some(c => c.phoneNumber === strPhone);

    if (isEmailNew || isPhoneNew) {
      const newSecondary = await prisma.contact.create({
        data: {
          email: strEmail,
          phoneNumber: strPhone,
          linkedId: primaryContact.id,
          linkPrecedence: 'secondary'
        }
      });
      allRelatedContacts.push(newSecondary);
    }

    // STEP 7: Format and return the payload
    const emails = new Set<string>();
    const phoneNumbers = new Set<string>();
    const secondaryContactIds: number[] = [];

    // Prioritize primary contact info at the start of the arrays
    if (primaryContact.email) emails.add(primaryContact.email);
    if (primaryContact.phoneNumber) phoneNumbers.add(primaryContact.phoneNumber);

    for (const c of allRelatedContacts) {
      if (c.id !== primaryContact.id) {
        if (c.email) emails.add(c.email);
        if (c.phoneNumber) phoneNumbers.add(c.phoneNumber);
        secondaryContactIds.push(c.id);
      }
    }

    return res.status(200).json({
      contact: {
        primaryContactId: primaryContact.id, // NOTE: Check if your assignment PDF misspells this as 'primaryContatctId'
        emails: Array.from(emails),
        phoneNumbers: Array.from(phoneNumbers),
        secondaryContactIds
      }
    });

  } catch (error) {
    console.error('Reconciliation Error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});