# Tome of Lotus: requirements

Date: 2026-12-25. Status: approved by the author on 2026-12-25 (Phase 1 gate in `docs/PROCESS.md`).

This is the single source of truth for what the product does. Changes go here first, then to the e2e test, then to the code.

## What it is

A multi-user web app where Flesh and Blood players keep journals ("articles") about a hero's deck. An article is created for a hero in a format, shows its deck's record against every hero legal in its format (results come from Fabrary), and holds dated, Notion-style sections with text, images, decklists and card references. Articles are public, private or shared with friends.

## Users

- **Author:** any signed-in user, writing their own articles.
- **Friend:** a user with a mutual, accepted friendship. Reads articles shared with friends. Read only.
- **Reader:** anyone, signed in or not, reading public articles.

Sign-up is open to anyone.

## Goals

- Write and edit articles entirely in the browser, Notion-style, with autosave.
- See a deck's record against every legal hero in the format without tallying anything by hand.
- Track deck changes over time: several decklists per article, record per list.
- Share articles publicly, privately or with friends.
- Find other people's public articles and friends' articles.

## Non-goals for v1 (each approved by the author on 2026-12-25)

- No manual game logging: results only come from Fabrary.
- No comments, likes or edits by anyone other than the owner.
- No mobile editing and no deploy: desktop only, running locally.
- No notifications (email or in-app alerts) for friend requests or new sections.

## Anti-goals (failure even if it technically works)

- Anything these requirements promise that the author cannot do by hand in the browser.
- Having to tally records by hand.
- Losing written content: an edit that does not survive a reload.

## Constraints

- Runs locally for now (for example with Docker). Going live is a later decision; the design should not rule out cheap hosting.
- Desktop browsers only.
- Sign-in with email and password (with password reset). Sign-in with Google is postponed (R-02).
- Deck data and game results come from Fabrary deck URLs.
- Look and feel: Notion for editing; Fablazing journal articles for article structure (not their look, branding or text). The style follows the Flesh and Blood set One Lotus (fire, blue water, lotus petals, gold), dark, with a plain font (chosen by the author on 2026-12-31).

## Risk to resolve in Phase 2

Fabrary has no public API and blocks embedding (finding from v1). Reading decklists and game results from a Fabrary URL may require scraping, which can break and may conflict with Fabrary's terms. Phase 2 must confirm a workable source for R-10, R-57, R-60 to R-63 before they are built; if none exists, these requirements come back to the author.

## Requirements

Names in quotes are working labels for buttons and pages; the design may refine them.

### Accounts

```
R-01 Sign up with email and password
  Given I am not signed in
  When I open the site, choose "Sign up", enter an email, a password and a username, and submit
  Then I am signed in and see the main page
  And I can sign out and sign back in with that email and password

R-02 Sign in with Google (postponed by the author on 2026-12-31; not part of the product for now)
  Given I am not signed in
  When I choose "Continue with Google" and complete Google's sign-in
  Then, the first time, I am asked to choose a username, and then see the main page
  And next time I go straight to the main page

R-03 Usernames are unique
  Given a user "lotus" exists
  When I sign up and choose the username "lotus"
  Then I see that the username is taken and can choose another

R-04 Reset a forgotten password
  Given I have an email and password account
  When I choose "Forgot password", enter my email, and follow the link in the email I receive
  Then I can set a new password and sign in with it
  And the old password no longer works

R-05 Signed-out visitors
  Given I am not signed in
  When I open the main page
  Then I am asked to sign in or sign up
  But a link to a public article or a user profile opens without signing in
```

### Main page

```
R-10 Create an article for a hero
  Given I am signed in on the main page
  When I click "Create article", choose a format and a hero, enter a title, choose a visibility,
    optionally paste a Fabrary deck URL, and submit
  Then the article opens with that hero's image, name and format
  And it appears under "My Articles"
  And if I gave a deck, it is the article's first list, shown in the record table

R-11 Reject a deck that does not fit
  Given I am creating an article
  When I paste a URL that is not a readable Fabrary deck and submit
  Then I see an error saying the deck could not be read, and no article is created
  And a deck for another hero or format is refused with a message naming both, and no article is created
  And what I had entered is still there

R-12 My articles
  Given I am signed in and own articles
  When I open the main page
  Then "My Articles" lists all my articles and no others, whatever their visibility
  And each shows its hero's full art, or the hero's card without it, in the hero's colours,
    with title, hero, format, the latest list's record, visibility and last-updated date
  And clicking one opens it for editing

R-13 Delete an article
  Given I am on the main page with an article in "My Articles"
  When I click the delete button beside it and confirm
  Then it disappears from the list and its URL no longer opens it, for anyone
  And if I cancel the confirmation nothing changes

R-14 Public articles
  Given other users have public articles
  When I open "Public Articles" from the main page
  Then it lists public articles from all users and no others, newest first,
    each looking as in "My Articles", with the author instead of the visibility
  And I can filter the list by hero and by format

R-15 Friends' articles
  Given a friend has an article with visibility "friends"
  When I open "Friend Articles" from the main page
  Then it is listed there, looking as in "Public Articles"
  And an article of a user who is not my friend never appears there

R-16 Choose a hero from images
  Given I am creating an article
  When I choose a format
  Then I see the heroes legal in that format, each with image and name, and no others
  And the formats are Classic Constructed, Silver Age and Living Legend, for now
  And heroes that are not playable, or whose full art is missing (docs/MISSING-ART.md), are not offered
  And typing part of a name leaves only the heroes that match
  And I can change the format or the hero before I submit, without losing the title I typed

R-17 An article without a deck
  Given I created an article without a deck
  When anyone allowed to see it opens it
  Then the record says there is no deck yet
  And when I add a decklist block, that list becomes the current list and its record shows

R-18 Choose the side of a two-sided hero
  Given I own an article whose hero has a front and a back
  When I choose "Back" for the hero's side
  Then the article shows the back of the hero's card, also after I reload
  And readers, and the lists that show the article's hero, see the same side
  And an article whose hero has one side offers no choice
  And a new article starts with the front

R-19 Switch between the lists
  Given I am signed in
  When I click "My Articles", "Public Articles" or "Friend Articles" in the header
  Then a page opens with only that list, and its link is marked
  And reloading it, or going back, shows the same list again
  And a visitor who is not signed in gets the sign-in page instead
```

### Article settings and visibility

```
R-20 Change an article's visibility or title
  Given I own an article
  When I change its visibility (public, private, friends) or its title
  Then the change is kept after I reload
  And who can see the article changes accordingly (R-21 to R-23)

R-21 Public article
  Given an article is public
  Then anyone can read it, signed in or not, from its URL, the Public articles list and the author's profile

R-22 Private article
  Given an article is private
  When anyone other than its owner opens its URL
  Then they see "not found"
  And it is not listed anywhere for them

R-23 Friends article
  Given an article has visibility "friends"
  Then the owner's friends can read it
  And anyone else opening its URL sees "not found"

R-24 Readers cannot edit
  Given I am reading an article I do not own
  Then I see no edit, add, delete or refresh controls
  And I cannot change the article by any action on the page
```

### Friends and profiles

```
R-30 Profile page
  Given a user "lotus"
  When I open their profile
  Then I see their username and their articles I am allowed to see (public ones; friends ones too if we are friends)

R-31 Send a friend request
  Given I am signed in and viewing the profile of a user who is not my friend
  When I click "Add friend"
  Then the button shows the request is pending

R-32 Accept or decline a request in Settings
  Given another user sent me a friend request
  When I open Settings
  Then I see the pending request and can accept or decline it
  And after accepting, we are friends both ways and each sees the other's friends articles
  And after declining, we are not friends

R-33 Remove a friend
  Given I have a friend
  When I open Settings and remove them
  Then neither of us sees the other's friends articles any more
```

### Sections

```
R-40 Add a section
  Given I am signed in and viewing my article
  When I click "Add section" below the last section and enter a title
  Then the section appears at the bottom of the article with today's date
  And "Add section" is now below it
  And the section and its date are still there after I reload
  And a reader allowed to see the article sees it

R-41 Rename a section
  Given my article has a section
  When I edit its title
  Then the new title is saved automatically and kept after reload
  And the creation date does not change

R-42 Delete a section
  Given my article has a section
  When I delete it and confirm
  Then it and its blocks are gone, also after reload
  And if I cancel nothing changes

R-43 Collapse and expand sections
  Given an article with several sections
  When I open it
  Then every section is expanded
  And I can collapse and expand any section by clicking its header

R-44 Text block
  Given my article has a section
  When I add a text block and write paragraphs with bold, italic, headings, bullet lists and links
  Then the formatted text is saved automatically and kept after reload

R-45 Image block
  Given my article has a section
  When I add an image block, upload an image and optionally type a caption
  Then the image and caption show in the section and are kept after reload

R-46 Card reference
  Given I am writing in a text block
  When I insert a reference to a card by typing part of its name and picking it from suggestions
  Then the card name shows as a reference
  And hovering it shows the card image, for me and for readers

R-47 Decklist block
  Given my article has a section
  When I add a decklist block and paste a Fabrary deck URL
  Then the block shows the deck name, a link to Fabrary, equipment and weapons,
    and the deck grouped by pitch (red, yellow, blue) with card images and counts
  And this list becomes the article's latest list (R-51)
  And a URL that cannot be read shows an error and adds nothing

R-48 Arrange blocks
  Given a section has several blocks
  When I move a block up or down, or delete it
  Then the new order, or the removal, is kept after reload

R-49 Autosave
  Given I am editing anything in my article (titles, blocks)
  When I stop typing or make a change
  Then it is saved without pressing a Save button
  And reloading the page shows the change
```

### Record table

```
R-50 Record against every legal hero
  Given my article's latest list has game results on Fabrary
  When anyone allowed to see the article opens it
  Then the record table shows that list's wins and losses against every hero legal in the article's format
  And legal heroes never played against show 0-0
  And a retired (Living Legend) hero, or any other hero not legal in the format, is listed only if that list has games against it
  And so is a hero that is not playable; a hero whose full art is missing is listed as any other
  And if the list's results were never fetched, the page says so

R-51 Latest list
  Given an article whose 1st section has list A and whose 4th section has list B
  When I open the article
  Then the record table shows list B's record and names it as the current list

R-52 Toggle to an older list
  Given an article with more than one list
  When I pick an older list in the record table
  Then the table shows that list's record
  And I can switch back to the latest list

R-53 Refresh results
  Given I own the article
  When I click "Refresh results" on the record table
  Then the results are fetched again from Fabrary and the table updates
  And readers see the updated record
  And results are not fetched on every page view
  And if the results cannot be fetched, I see an error and the old results stay
```

### Card images

```
R-70 Card images come from Card Vault
  Given a card or hero is shown anywhere in the app
  When the page opens
  Then its image comes from Card Vault, in the same name and pitch
  And a card that Card Vault does not have shows its name without an image
  And if Card Vault cannot be reached, the page still opens and shows the names
```

### Hero pages

```
R-71 An article looks like its hero
  Given an article for a hero
  When anyone allowed to see it opens it
  Then the page uses that hero's own colours and background
  And if there is full art named after the hero's card, that picture shows, without fading and with nothing over it but the credit; if not, the hero's card shows
  And the picture fills its box, on the article and in the lists; only one of other proportions than the box loses a little at its edges
  And no picture has the hero's name or class printed on it
  And art of another version of the hero is not used
  And if the artist of the full art is known, "Illustration by" and their name show at the bottom of the picture, beside a small Flesh and Blood logo, on the article and in the lists
  And if the back is chosen, the picture and colours are those of the back
  And all text stays readable

R-72 One header on every page, with art below it on the lists
  Given I am signed in
  When I open any page
  Then a slim header shows the app's name on the left, and on the right the links "My Articles", "Public Articles" and "Friend Articles" and my account
  And on those three pages a strip of the art of the set One Lotus, without its logo, lies between the header and the list
  And "Create article" is above the list on "My Articles"
  And on an article the header does not cover the hero's picture
  And in a narrow window nothing in the header is cut off
```

## Traceability

| ID   | Requirement                                     | E2E test                                                                         | Status    |
| ---- | ----------------------------------------------- | -------------------------------------------------------------------------------- | --------- |
| R-01 | Sign up with email and password                 | `e2e/accounts.spec.ts` › `R-01 sign up with email and password`                  | accepted  |
| R-02 | Sign in with Google                             | none                                                                             | postponed |
| R-03 | Usernames are unique                            | `e2e/accounts.spec.ts` › `R-03 usernames are unique`                             | accepted  |
| R-04 | Reset a forgotten password                      | `e2e/accounts.spec.ts` › `R-04 reset a forgotten password`                       | accepted  |
| R-05 | Signed-out visitors                             | `e2e/accounts.spec.ts` › `R-05 signed-out visitors`                              | accepted  |
| R-10 | Create an article for a hero                    | `e2e/main-page.spec.ts` › `R-10 create an article for a hero`                    | accepted  |
| R-11 | Reject a deck that does not fit                 | `e2e/main-page.spec.ts` › `R-11 reject a deck that does not fit`                 | accepted  |
| R-12 | My articles                                     | `e2e/main-page.spec.ts` › `R-12 my articles`                                     | accepted  |
| R-13 | Delete an article                               | `e2e/main-page.spec.ts` › `R-13 delete an article`                               | accepted  |
| R-14 | Public articles                                 | `e2e/main-page.spec.ts` › `R-14 public articles`                                 | accepted  |
| R-15 | Friends' articles                               | `e2e/main-page.spec.ts` › `R-15 friends' articles`                               | accepted  |
| R-16 | Choose a hero from images                       | `e2e/main-page.spec.ts` › `R-16 choose a hero from images`                       | green     |
| R-17 | An article without a deck                       | `e2e/record.spec.ts` › `R-17 an article without a deck`                          | accepted  |
| R-18 | Choose the side of a two-sided hero             | `e2e/main-page.spec.ts` › `R-18 choose the side of a two-sided hero`             | accepted  |
| R-19 | Switch between the lists                        | `e2e/main-page.spec.ts` › `R-19 switch between the lists`                        | accepted  |
| R-20 | Change an article's visibility or title         | `e2e/visibility.spec.ts` › `R-20 change an article's visibility or title`        | accepted  |
| R-21 | Public article                                  | `e2e/visibility.spec.ts` › `R-21 public article`                                 | accepted  |
| R-22 | Private article                                 | `e2e/visibility.spec.ts` › `R-22 private article`                                | accepted  |
| R-23 | Friends article                                 | `e2e/visibility.spec.ts` › `R-23 friends article`                                | accepted  |
| R-24 | Readers cannot edit                             | `e2e/visibility.spec.ts` › `R-24 readers cannot edit`                            | accepted  |
| R-30 | Profile page                                    | `e2e/friends.spec.ts` › `R-30 profile page`                                      | accepted  |
| R-31 | Send a friend request                           | `e2e/friends.spec.ts` › `R-31 send a friend request`                             | accepted  |
| R-32 | Accept or decline a request in Settings         | `e2e/friends.spec.ts` › `R-32 accept or decline a request in Settings`           | accepted  |
| R-33 | Remove a friend                                 | `e2e/friends.spec.ts` › `R-33 remove a friend`                                   | accepted  |
| R-40 | Add a section                                   | `e2e/sections.spec.ts` › `R-40 add a section`                                    | accepted  |
| R-41 | Rename a section                                | `e2e/sections.spec.ts` › `R-41 rename a section`                                 | accepted  |
| R-42 | Delete a section                                | `e2e/sections.spec.ts` › `R-42 delete a section`                                 | accepted  |
| R-43 | Collapse and expand sections                    | `e2e/sections.spec.ts` › `R-43 collapse and expand sections`                     | accepted  |
| R-44 | Text block                                      | `e2e/sections.spec.ts` › `R-44 text block`                                       | accepted  |
| R-45 | Image block                                     | `e2e/sections.spec.ts` › `R-45 image block`                                      | accepted  |
| R-46 | Card reference                                  | `e2e/sections.spec.ts` › `R-46 card reference`                                   | accepted  |
| R-47 | Decklist block                                  | `e2e/sections.spec.ts` › `R-47 decklist block`                                   | accepted  |
| R-48 | Arrange blocks                                  | `e2e/sections.spec.ts` › `R-48 arrange blocks`                                   | accepted  |
| R-49 | Autosave                                        | `e2e/sections.spec.ts` › `R-49 autosave`                                         | accepted  |
| R-50 | Record against every legal hero                 | `e2e/record.spec.ts` › `R-50 record against every legal hero`                    | green     |
| R-51 | Latest list                                     | `e2e/record.spec.ts` › `R-51 latest list`                                        | accepted  |
| R-52 | Toggle to an older list                         | `e2e/record.spec.ts` › `R-52 toggle to an older list`                            | accepted  |
| R-53 | Refresh results                                 | `e2e/record.spec.ts` › `R-53 refresh results`                                    | accepted  |
| R-70 | Card images come from Card Vault                | `e2e/card-images.spec.ts` › `R-70 card images come from Card Vault`              | accepted  |
| R-71 | An article looks like its hero                  | `e2e/hero-pages.spec.ts` › `R-71 an article looks like its hero`                 | green     |
| R-72 | One header on every page, with art on the lists | `e2e/main-page.spec.ts` › `R-72 one header on every page, with art on the lists` | green     |
