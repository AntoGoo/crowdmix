import {
  pgTable,
  uuid,
  varchar,
  integer,
  real,
  timestamp,
  pgEnum,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const stemCategoryEnum = pgEnum('stem_category', [
  'bass',
  'drums',
  'hihat',
  'synth',
  'sample',
]);

export const votePhaseEnum = pgEnum('vote_phase', [
  'waiting',
  'voting',
  'countdown',
  'playing',
]);

export const admins = pgTable('admins', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const sessions = pgTable('sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  bpm: integer('bpm').notNull().default(128),
  totalBars: integer('total_bars').notNull().default(16),
  beatsPerBar: integer('beats_per_bar').notNull().default(4),
  voteDuration: integer('vote_duration').notNull().default(30),
  currentPhase: votePhaseEnum('current_phase').notNull().default('waiting'),
  currentRound: integer('current_round').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const stems = pgTable('stems', {
  id: uuid('id').defaultRandom().primaryKey(),
  sessionId: uuid('session_id')
    .references(() => sessions.id, { onDelete: 'cascade' })
    .notNull(),
  category: stemCategoryEnum('category').notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  filename: varchar('filename', { length: 512 }).notNull(),
  filepath: varchar('filepath', { length: 1024 }).notNull(),
  duration: real('duration'),
  bpm: real('bpm'),
  position: integer('position').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const rounds = pgTable('rounds', {
  id: uuid('id').defaultRandom().primaryKey(),
  sessionId: uuid('session_id')
    .references(() => sessions.id, { onDelete: 'cascade' })
    .notNull(),
  roundNumber: integer('round_number').notNull(),
  phase: votePhaseEnum('phase').notNull(),
  startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
  endedAt: timestamp('ended_at', { withTimezone: true }),
});

export const votes = pgTable(
  'votes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sessionId: uuid('session_id')
      .references(() => sessions.id, { onDelete: 'cascade' })
      .notNull(),
    roundId: uuid('round_id')
      .references(() => rounds.id, { onDelete: 'cascade' })
      .notNull(),
    visitorId: varchar('visitor_id', { length: 64 }).notNull(),
    stemId: uuid('stem_id')
      .references(() => stems.id, { onDelete: 'cascade' })
      .notNull(),
    category: stemCategoryEnum('category').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    // 1 vote par visitor par catégorie par round
    uniqueVote: uniqueIndex('votes_round_visitor_category_idx').on(
      table.roundId,
      table.visitorId,
      table.category,
    ),
  }),
);
