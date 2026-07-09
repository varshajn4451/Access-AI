import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Cleaning existing records...');
  // Delete in dependency order
  await prisma.notification.deleteMany();
  await prisma.message.deleteMany();
  await prisma.groupMember.deleteMany();
  await prisma.group.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.accessibilitySettings.deleteMany();
  await prisma.user.deleteMany();

  console.log('Seeding users...');
  const passwordHash = await bcrypt.hash('Demo@1234', 12);

  // 1. Arun Kumar (Deaf)
  const arun = await prisma.user.create({
    data: {
      name: 'Arun Kumar',
      email: 'arun@demo.com',
      phoneNumber: '+911111111111',
      passwordHash,
      disabilityType: JSON.stringify(['deaf']),
      settings: {
        create: {
          hapticEnabled: true,
          hapticIntensity: 'high',
          voiceSpeed: 1.0,
          voicePitch: 1.0,
          highContrast: false,
          largeText: false,
          screenReaderMode: false,
          notificationPreferences: JSON.stringify({}),
        },
      },
    },
  });

  // 2. Meera Sharma (Motor)
  const meera = await prisma.user.create({
    data: {
      name: 'Meera Sharma',
      email: 'meera@demo.com',
      phoneNumber: '+912222222222',
      passwordHash,
      disabilityType: JSON.stringify(['motor']),
      settings: {
        create: {
          hapticEnabled: true,
          hapticIntensity: 'medium',
          voiceSpeed: 0.9,
          voicePitch: 1.0,
          highContrast: true,
          largeText: true,
          screenReaderMode: false,
          notificationPreferences: JSON.stringify({}),
        },
      },
    },
  });

  // 3. Rajan Iyer (Blind)
  const rajan = await prisma.user.create({
    data: {
      name: 'Rajan Iyer',
      email: 'rajan@demo.com',
      phoneNumber: '+913333333333',
      passwordHash,
      disabilityType: JSON.stringify(['blind']),
      settings: {
        create: {
          hapticEnabled: false,
          hapticIntensity: 'off',
          voiceSpeed: 1.1,
          voicePitch: 1.0,
          highContrast: false,
          largeText: false,
          screenReaderMode: true,
          notificationPreferences: JSON.stringify({}),
        },
      },
    },
  });

  console.log('Seeding events (1-2 weeks in future)...');
  const now = new Date();

  const addDays = (date: Date, days: number) => {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  };

  await prisma.event.create({
    data: {
      title: 'Yoga for Wellbeing',
      description:
        'An inclusive wellness and yoga flow session adapted for all body types and abilities.',
      datetime: addDays(now, 8),
      location: 'Community Center & Online',
      category: 'health',
      accessibilityFeatures: JSON.stringify(['wheelchair_accessible', 'audio_description']),
    },
  });

  await prisma.event.create({
    data: {
      title: 'Tech Accessibility Summit',
      description:
        'Annual gathering of accessibility champions, discussing web standards and modern assistive engineering.',
      datetime: addDays(now, 10),
      location: 'Grand Ballroom & Zoom',
      category: 'education',
      accessibilityFeatures: JSON.stringify([
        'sign_language',
        'wheelchair_accessible',
        'audio_description',
      ]),
    },
  });

  await prisma.event.create({
    data: {
      title: 'Art Therapy Workshop',
      description: 'Explore artistic expression in a sensory-friendly, relaxed environment.',
      datetime: addDays(now, 12),
      location: 'Creative Arts Studio',
      category: 'social',
      accessibilityFeatures: JSON.stringify(['wheelchair_accessible']),
    },
  });

  await prisma.event.create({
    data: {
      title: 'Music & Movement Session',
      description:
        'Feel the rhythm through custom low-frequency subwoofers and visual choreography cues.',
      datetime: addDays(now, 14),
      location: 'Acoustic Labs Studio B',
      category: 'social',
      accessibilityFeatures: JSON.stringify(['sign_language', 'wheelchair_accessible']),
    },
  });

  await prisma.event.create({
    data: {
      title: 'Career Guidance Webinar',
      description:
        'Interactive panel of professionals offering career mentorship for adaptive workspace setups.',
      datetime: addDays(now, 7),
      location: 'Virtual Webinar Room',
      category: 'education',
      accessibilityFeatures: JSON.stringify(['sign_language', 'audio_description']),
    },
  });

  console.log('Seeding groups...');
  // Family Group: Arun, Meera, Rajan
  const familyGroup = await prisma.group.create({
    data: {
      name: 'Family Group',
      description: 'A cozy private group for staying in touch.',
      createdBy: arun.id,
      vibrationPattern: JSON.stringify([100, 50, 100]),
      members: {
        create: [
          { userId: arun.id, role: 'admin' },
          { userId: meera.id, role: 'member' },
          { userId: rajan.id, role: 'member' },
        ],
      },
    },
  });

  // Work Updates: Arun, Meera, Rajan
  const workGroup = await prisma.group.create({
    data: {
      name: 'Work Updates',
      description: 'Important announcements and links.',
      createdBy: meera.id,
      vibrationPattern: JSON.stringify([200, 100, 200]),
      members: {
        create: [
          { userId: meera.id, role: 'admin' },
          { userId: arun.id, role: 'member' },
          { userId: rajan.id, role: 'member' },
        ],
      },
    },
  });

  console.log('Seeding messages...');
  // Family Group Messages
  await prisma.message.create({
    data: {
      groupId: familyGroup.id,
      senderId: arun.id,
      content: 'Hello everyone! Glad we got this chat set up.',
      messageType: 'text',
      readBy: JSON.stringify([]),
      sentAt: new Date(Date.now() - 1000 * 60 * 60 * 2), // 2 hours ago
    },
  });
  await prisma.message.create({
    data: {
      groupId: familyGroup.id,
      senderId: meera.id,
      content: 'Hey Arun! System is super smooth. Dictating this message using voice.',
      messageType: 'text',
      readBy: JSON.stringify([]),
      sentAt: new Date(Date.now() - 1000 * 60 * 60 * 1.5), // 1.5 hours ago
    },
  });
  await prisma.message.create({
    data: {
      groupId: familyGroup.id,
      senderId: rajan.id,
      content: 'Hi both, screen reader read those back beautifully. Vibration alerts feel great.',
      messageType: 'text',
      readBy: JSON.stringify([]),
      sentAt: new Date(Date.now() - 1000 * 60 * 60 * 1), // 1 hour ago
    },
  });

  // Work Updates Messages
  await prisma.message.create({
    data: {
      groupId: workGroup.id,
      senderId: meera.id,
      content: 'Reminder that we have the Tech Summit coming up next week.',
      messageType: 'text',
      readBy: JSON.stringify([]),
      sentAt: new Date(Date.now() - 1000 * 60 * 120),
    },
  });
  await prisma.message.create({
    data: {
      groupId: workGroup.id,
      senderId: arun.id,
      content: 'Got it. I will register and request a sign-language interpreter spot.',
      messageType: 'text',
      readBy: JSON.stringify([]),
      sentAt: new Date(Date.now() - 1000 * 60 * 90),
    },
  });
  await prisma.message.create({
    data: {
      groupId: workGroup.id,
      senderId: rajan.id,
      content: 'I already booked my slot. Accessible features look very promising.',
      messageType: 'text',
      readBy: JSON.stringify([]),
      sentAt: new Date(Date.now() - 1000 * 60 * 30),
    },
  });

  console.log('Database seeded successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
