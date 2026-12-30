# CoLiving: Product Requirements Document

| | |
| --- | --- |
| Product | Co-Living Space Platform (shown in the app as "CoLiving") |
| Describes | The `develop` branch at commit `76dd4bd` (merge of PR #10) |
| Last updated | 30 December 2026 |
| Related | [Technical documentation](TECHNICAL.md), [README](../README.md) |

**How claims are marked.** Statements about the product were checked against the code. Anything that was not checked for this document carries a **Not checked** or **Reported** label. "Reported" means the number comes from the project's own release notes and was not measured again.

## 1. Problem

Students and working professionals who move to a new city look for shared rooms through brokers, social media groups and word of mouth. Three things go wrong:

- Listings are scattered, and rent, deposit and house rules are often unclear until a visit.
- People end up living with strangers whose sleep, cleanliness or guest habits clash with their own.
- Neither side can easily tell whether the other person is genuine.

Owners have the matching problem: requests arrive through many channels, and there is no single record of who lives in which bed.

These statements come from the project brief. They are **not checked** against user research.

## 2. Goals

**Primary**

1. Put accommodation discovery online, with clear rent, deposit, rules and free beds.
2. Help people choose compatible roommates with a visible score and reasons.
3. Improve safety through email verification, ID review and admin approval of listings.
4. Give owners simple tools to list rooms and handle booking requests.

**Secondary**

1. Smart filters on listings and roommates.
2. Occupancy and demand insights for the platform team.
3. Support for many cities without code changes.

## 3. Users and roles

| Role | Who they are | How the account is created |
| --- | --- | --- |
| Visitor | Anyone who is not signed in | No account |
| Tenant | A student or working professional looking for a room | Sign-up |
| Owner | A person who lists properties and rooms | Sign-up |
| Admin | The platform team | Demo data or directly in the database. Sign-up rejects the admin role |

An account has exactly one role. A new account must confirm its email with a 6-digit code before it can sign in.

There are two separate kinds of verification:

- **Email verified**: the person entered the code sent to their address. Required to sign in.
- **ID verified**: an admin reviewed the ID link or reference the person submitted. Optional, and shown as a "Verified" or "Verified Host" badge.

## 4. Features by role

### Visitor

- Browse approved properties, and search by name, area or city.
- Filter by minimum and maximum budget, room type, gender preference and amenity. The page searches city through the text box; the API also has a separate city filter.
- Open a property page: rooms, rent, deposit, free beds, house rules, amenities and current roommates.
- Browse roommate profiles. Without saved preferences, every score is a neutral 50%.
- Create a tenant or owner account.

### Tenant

- Everything a visitor can do.
- Edit name, phone, occupation and bio.
- Set roommate preferences: city, budget range, room type, sleep schedule, cleanliness (1 to 5), smoking, pets and work from home.
- See a compatibility score and up to three reasons for each roommate profile, and for each current resident of a property who has saved preferences.
- Request to book a room with a move-in date and a short introduction.
- Follow each request in My Bookings: Pending, Approved, Rejected, Cancelled or Moved out.
- Cancel a pending or approved booking. Cancelling an approved one frees the bed.
- Submit an ID link or reference for verification.
- Report an issue and see their earlier reports.
- Receive booking updates in the notification bell and by email.

### Owner

- Add and edit properties: name, address, city, gender preference, description, house rules and amenities. New properties wait for admin approval.
- Add and edit rooms: type, rent, deposit, capacity, and available-from date. An existing room can be paused with "Accepting booking requests".
- Approve or reject booking requests. Approving takes one bed, and a full room closes automatically.
- See current tenants and mark them as moved out, which frees the bed.
- See past tenants and closed requests.
- Edit their profile, submit an ID and report an issue.
- Receive a notification and email for new requests and cancellations.

### Admin

- See the KPI cards described in section 6.
- See occupancy and demand by city, and a summary by room type.
- Verify or reject a user's ID, and activate or deactivate accounts.
- Approve or reject property listings.
- Add and remove amenities in four categories: Essentials, Connectivity, Safety and Lifestyle.
- Move complaints to In review or Resolved.
- Open the Owner Portal for properties the admin account itself created.

### How the compatibility score works

The score is points earned out of 100, rounded to a whole percentage.

| Factor | Points | Rule |
| --- | --- | --- |
| Preferred city | 20 | Same city, ignoring upper and lower case |
| Budget | 20 | Ranges overlap: 20. No overlap: 5 |
| Sleep schedule | 15 | Same schedule, or either person is flexible |
| Cleanliness | 15 | Same level: 15. One apart: 11. Two apart: 6. More: 0 |
| Smoking | 10 | Same answer |
| Pets | 10 | Same answer |
| Work from home | 5 | Same answer |
| Guest policy | 5 | Same policy |

Guest policy counts towards the score and is stored for each user, but the profile page has no field for it. Everyone who signs up therefore keeps the default, "occasional". Roommate gender preference is also stored, but it has no field and does not affect the score.

## 5. User flow

### Main flow, from sign-up to move-out

1. A tenant signs up and enters the 6-digit code from the email.
2. The tenant lands on Profile and fills in personal details and roommate preferences.
3. On Explore Spaces, the tenant filters and opens a property.
4. The tenant checks the rooms and the match with current roommates.
5. The tenant picks a room and move-in date and sends a request.
6. The owner gets a notification and an email, and approves or rejects the request in the Owner Portal.
7. The tenant gets a notification and an email. On approval, the room's free beds drop by one.
8. When the tenant leaves, the owner marks them as moved out. The bed is free again and the tenant is notified.

### Supporting flows

- **Listing:** the owner adds a property and its rooms, an admin approves it, and it appears on Explore Spaces.
- **ID verification:** the user submits a link or reference, the status becomes pending, and an admin verifies or rejects it. The user is not notified of the result.
- **Complaint:** any signed-in user reports an issue, and an admin moves it from Open to In review to Resolved.

## 6. KPIs and how each is calculated

All figures are calculated live from the database when the admin page loads. Percentages are rounded to whole numbers and show 0% when there is nothing to divide by.

| KPI | Calculation | Good to know |
| --- | --- | --- |
| Registered users | Count of all accounts | Includes admins, deactivated accounts, and accounts that never confirmed their email |
| Verified users | Accounts with ID status "verified" | This is the ID check, not email verification |
| Monthly active users | Active accounts whose last activity was in the past 30 days | Activity is any signed-in API request, saved at most once an hour. Includes admins |
| Profile completion | Tenants and owners with phone, gender, occupation and bio all filled ÷ all tenants and owners | Admins are left out |
| Successful roommate matches | Distinct pairs of tenants who each have an approved or completed booking in the same property, with overlapping stays | They may be in different rooms. A stay with no move-out date counts as ongoing |
| Approved properties | Approved properties, shown against all properties | Pending count is shown below |
| Occupancy rate | Occupied beds ÷ total beds, across all rooms | Includes rooms in unapproved properties and paused rooms |
| Booking conversion | Approved plus completed bookings ÷ all booking requests | A request that was approved and later cancelled counts as not converted |

**Demand by city.** For each city, the app divides the booking requests of the last 30 days by the open beds in approved properties:

| Level | Rule |
| --- | --- |
| High | At least one request, and either no open beds or a ratio of 1 or more |
| Medium | Ratio from 0.4 to below 1 |
| Low | No requests in 30 days, or a ratio below 0.4 |

City occupancy counts approved properties only, so it can differ from the platform occupancy rate. "Tenants interested" counts active tenants who set that city as their preferred city.

No numeric KPI targets have been agreed.

## 7. Non-functional requirements and results

| Requirement | Result | Evidence |
| --- | --- | --- |
| Page load under 3 seconds | Lighthouse mobile performance 92 to 94, largest contentful paint 2.5 to 2.9 s on public pages | Reported, measured on a local production build. Not checked on a hosted site |
| Small first load | Main JavaScript bundle is 94.9 KB gzipped; most other pages load on demand | Checked by running the build |
| Accessibility | Lighthouse 100 on public pages | Reported. Not a full accessibility audit |
| Best practices | Lighthouse 100 on public pages | Reported |
| Mobile first | No sideways scrolling at 320 and 375 px, tap targets at least 36 px | Reported |
| Secure sign-in and role-based access | Hashed passwords, signed tokens, role checks on protected routes, rate limits | Checked in the code and by calling the API |
| Encrypted traffic | Depends on the hosting provider's HTTPS | Not checked, because nothing is deployed yet |
| Many cities | City is data, not code. A new city needs no release | Checked in the code |
| Automated tests | 28 of 28 pass | Checked by running `npm test` |

Load, uptime and backup recovery have not been tested.

## 8. Scope

### In scope

- A responsive web app for tenants, owners and admins.
- Shared and private room listings.
- Roommate profiles and compatibility matching.
- Booking requests, approvals, move-in dates and move-outs.
- In-app and email booking notifications.
- An admin console with KPIs, approvals, verification and complaints.

### Out of scope

- **Payments of any kind.** Rent and deposit are displayed for information only. The app does not collect, hold or refund money.
- Native mobile apps.
- AI pricing or AI recommendations. The compatibility score is a fixed formula.

## 9. Assumptions

These are working assumptions, **not checked** with users or a lawyer.

- Owners and tenants arrange rent, deposits and contracts outside the platform.
- Users have an email address they can open during sign-up.
- An admin is available to review listings and IDs. No review time is promised.
- Admins can judge an ID from the link or reference supplied. The app does not store the document or check it with an outside service.
- One booking takes one bed.
- Owners keep move-outs up to date, because occupancy depends on it.
- One currency is enough. The app currently shows amounts with "$".

## 10. Known gaps in this version

- There is no password reset or change-password feature. A user who forgets their password needs help from someone with database access.
- Opening an unapproved property by its direct address still shows it. It is hidden from Explore Spaces and cannot be booked.
- A room's available-from date is shown to the owner only, and the app accepts a move-in date before it.
- Deactivating an account blocks new sign-ins, but an existing session keeps working until its token expires (7 days by default).
- The admin page loads its data when opened and after an admin action, so new items from other users need a page refresh.
- Unknown web addresses show an empty page body instead of a "not found" page.
- Several footer links, such as "Contact Us" and "Housing Guidelines", lead to unrelated pages.

## 11. Phase 2

- Property photos
- Private ID document upload
- Privacy and Terms pages
- Unlisting a property
- Deleting an account
- Notifying the owner when a property is approved
- Rejection notes from the owner on a booking
- Paging on Explore Spaces
- A custom domain with authenticated email sending (SPF and DKIM)
- Monitoring: Sentry for errors and an uptime check
- Paid hosting, so the API does not sleep

The brief also lists longer-term ideas: online rent payments and split bills, a mobile app, AI roommate recommendations, virtual tours, and community events and chat.
