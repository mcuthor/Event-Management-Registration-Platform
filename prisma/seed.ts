import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const email = "demo@eventhub.test";
  await prisma.organization.deleteMany({ where: { email } });

  const org = await prisma.organization.create({
    data: {
      name: "Demo Tech Club",
      email,
      phone: "+919876543210",
      passwordHash: await bcrypt.hash("Demo@12345", 12),
      description: "Demo organisation for reviewers.",
    },
  });

  const day = 24 * 60 * 60 * 1000;
  const event = await prisma.event.create({
    data: {
      orgId: org.id,
      title: "TechFest 2027",
      slug: "techfest-2027",
      description: "A two-hour tech meetup with talks and demos.",
      category: "Technology",
      date: new Date(Date.now() + 30 * day),
      startTime: "10:00",
      endTime: "12:00",
      mode: "OFFLINE",
      venue: "Main Auditorium, Delhi",
      organizerName: "Demo Tech Club",
      contactEmail: email,
      status: "PUBLISHED",
      maxRegistrations: 100,
      ticketCategories: {
        create: [
          { name: "General", quantity: 70 },
          { name: "Student Pass", quantity: 30 },
        ],
      },
    },
    include: { ticketCategories: true },
  });

  await prisma.event.create({
    data: {
      orgId: org.id,
      title: "Intro to Web Dev (past)",
      slug: "intro-to-web-dev",
      category: "Workshop",
      date: new Date(Date.now() - 20 * day),
      startTime: "14:00",
      endTime: "16:00",
      mode: "ONLINE",
      onlineLink: "https://meet.example.com/web-dev",
      organizerName: "Demo Tech Club",
      contactEmail: email,
      status: "CLOSED",
    },
  });

  const [general, student] = event.ticketCategories;
  const people = [
    ["Aarav Sharma", "aarav@example.com", general.id],
    ["Isha Verma", "isha@example.com", student.id],
    ["Rohan Gupta", "rohan@example.com", general.id],
  ];
  for (const [i, [name, mail, ticketCategoryId]] of people.entries()) {
    await prisma.registration.create({
      data: {
        registrationCode: `TF27-SEED${i + 1}`,
        eventId: event.id,
        ticketCategoryId,
        attendeeName: name,
        attendeeEmail: mail,
        answers: {},
      },
    });
  }
  console.log("Seeded. Login: demo@eventhub.test / Demo@12345");
}

main().finally(() => prisma.$disconnect());
