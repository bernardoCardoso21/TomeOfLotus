import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { user } from './auth-schema';

export * from './auth-schema';

export type DeckCard = {
  name: string;
  color?: 'Red' | 'Yellow' | 'Blue';
  quantity: number;
};

export const card = pgTable(
  'card',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    types: text('types').array().notNull(),
    pitch: integer('pitch'),
    isHero: boolean('is_hero').notNull(),
    legalFormats: text('legal_formats').array().notNull(),
    livingLegendFormats: text('living_legend_formats').array().notNull(),
    hasBack: boolean('has_back').notNull().default(false),
    imageUrl: text('image_url'),
    backImageUrl: text('back_image_url'),
    imageCheckedAt: timestamp('image_checked_at', { withTimezone: true }),
  },
  (table) => [index('card_name_idx').on(table.name)],
);

export const visibility = pgEnum('visibility', [
  'public',
  'private',
  'friends',
]);

export const heroSide = pgEnum('hero_side', ['front', 'back']);

export const friendshipStatus = pgEnum('friendship_status', [
  'pending',
  'accepted',
]);

export const friendship = pgTable(
  'friendship',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    requesterId: text('requester_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    addresseeId: text('addressee_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    status: friendshipStatus('status').notNull().default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // One row for two people, whoever asked.
    uniqueIndex('friendship_pair_idx').on(
      sql`least(${table.requesterId}, ${table.addresseeId})`,
      sql`greatest(${table.requesterId}, ${table.addresseeId})`,
    ),
    index('friendship_requester_idx').on(table.requesterId),
    index('friendship_addressee_idx').on(table.addresseeId),
    check(
      'friendship_two_people',
      sql`${table.requesterId} <> ${table.addresseeId}`,
    ),
  ],
);

export const article = pgTable(
  'article',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    visibility: visibility('visibility').notNull(),
    heroCardId: text('hero_card_id')
      .notNull()
      .references(() => card.id),
    format: text('format').notNull(),
    /** Which side of a two-sided hero the article shows. */
    heroSide: heroSide('hero_side').notNull().default('front'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    /** When the title, visibility or hero side last changed; sections move only updated_at. */
    settingsUpdatedAt: timestamp('settings_updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index('article_owner_idx').on(table.ownerId)],
);

export const section = pgTable(
  'section',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    articleId: uuid('article_id')
      .notNull()
      .references(() => article.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    title: text('title').notNull(),
    createdOn: date('created_on', { mode: 'string' }).notNull(),
    content: jsonb('content')
      .notNull()
      .default(sql`'[]'::jsonb`),
    version: integer('version').notNull().default(1),
    lastWriter: text('last_writer'),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index('section_article_idx').on(table.articleId)],
);

export const decklist = pgTable(
  'decklist',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    articleId: uuid('article_id')
      .notNull()
      .references(() => article.id, { onDelete: 'cascade' }),
    /** The deck the article was created from; other lists are named by blocks. */
    isCreationList: boolean('is_creation_list').notNull(),
    sourceUrl: text('source_url').notNull(),
    sourceDeckId: text('source_deck_id').notNull(),
    name: text('name').notNull(),
    heroCardId: text('hero_card_id')
      .notNull()
      .references(() => card.id),
    format: text('format').notNull(),
    cards: jsonb('cards').$type<DeckCard[]>().notNull(),
    fetchedAt: timestamp('fetched_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    /** Null until the results are fetched for the first time. */
    resultsFetchedAt: timestamp('results_fetched_at', { withTimezone: true }),
  },
  (table) => [index('decklist_article_idx').on(table.articleId)],
);

export const result = pgTable(
  'result',
  {
    decklistId: uuid('decklist_id')
      .notNull()
      .references(() => decklist.id, { onDelete: 'cascade' }),
    opponentHeroCardId: text('opponent_hero_card_id')
      .notNull()
      .references(() => card.id),
    wins: integer('wins').notNull(),
    losses: integer('losses').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.decklistId, table.opponentHeroCardId] }),
  ],
);

export const image = pgTable(
  'image',
  {
    /** Also the key in storage. */
    id: uuid('id').primaryKey(),
    articleId: uuid('article_id')
      .notNull()
      .references(() => article.id, { onDelete: 'cascade' }),
    mime: text('mime').notNull(),
    bytes: integer('bytes').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index('image_article_idx').on(table.articleId)],
);
