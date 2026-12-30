# CoLiving: Product Requirements Document

| | |
| --- | --- |
| Product | Co-Living Space Platform (shown in the app as "CoLiving") |
| Describes | The `develop` branch with the audit fixes, password reset and day 7 test fixes included |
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
- **ID verified**: an admin reviewed the ID document the person uploaded. Optional, and shown as a "Verified" or "Verified Host" badge.

## 4. Features by role

### Visitor

- Browse approved properties, and search by name, area or city.
- Filter by minimum and maximum budget, room type, gender preference and amenity. The page searches city through the text box; the API also has a separate city filter.
- Open an approved property page: rooms, rent, deposit, free beds, available-from date, house rules, amenities and current roommates.
- Browse roommate profiles. Without saved preferences, every score is a neutral 50%.
- Read housing guidelines and accommodation advice for students and professionals on the Resources page.
- Create a tenant or owner account, and reset a forgotten password with an emailed code.

### Tenant

- Everything a visitor can do.
- Edit name, phone, occupation, gender and bio, and change their password.
- Set roommate preferences: city, budget range, room type, sleep schedule, cleanliness (1 to 5), guests, preferred roommate gender, smoking, pets and work from home.
- See a compatibility score and up to three reasons for each roommate profile, and for each current resident of a property who has saved preferences.
- Request to book a room with a move-in date and a short introduction. The date can't be in the past or before the room is available, and single-gender properties accept only tenants of that gender.
- Follow each request in My Bookings: Pending, Approved, Rejected, Cancelled or Moved out.
- Cancel a pending or approved booking. Cancelling an approved one frees the bed.
- Upload an ID (JPG, PNG or PDF, up to 5 MB) for verification.
- Report an issue and see their earlier reports.
- Receive booking updates in the notification bell and by email.

### Owner

- Add and edit properties: name, address, city, gender preference, description, house rules and amenities. New properties wait for admin approval. Changing the name, address, city, description or gender preference of an approved property, or saving a rejected one, sends it for approval again.
- Add and edit rooms: type, rent, deposit, capacity, and available-from date. An existing room can be paused with "Accepting booking requests".
- Approve or reject booking requests. Approving takes one bed, and a full room closes automatically.
- See current tenants and mark them as moved out, which frees the bed.
- See past tenants and closed requests.
- Edit their profile, upload an ID and report an issue.
- Receive a notification and email for new requests, cancellations and listing decisions.

### Admin

- See the KPI cards described in section 6.
- See occupancy and demand by city, and a summary by room type.
- Download and check a user's ID, verify or reject it, and activate or deactivate accounts. Deactivating ends the user's access at once.
- Approve or reject property listings after seeing their rooms, rent, rules and amenities.
- Add and remove amenities, and create or rename amenity categories.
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
| Gender preference | 10 | Only counted when one of the two has a preference and the other person's gender is known. The total is then out of 110 |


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

- **Listing:** the owner adds a property and its rooms, an admin approves it, the owner is notified, and it appears on Explore Spaces.
- **ID verification:** the user uploads a document, the status becomes pending, and an admin verifies or rejects it. The user is notified of the result.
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
| Page load under 3 seconds | Lighthouse mobile performance 95 to 100, largest contentful paint 1.5 to 2.7 s on six public pages | Measured on a local production build before the audit fixes; home, property and Resources were measured again after them. Not checked on a hosted site |
| Small first load | Main JavaScript bundle is about 95 KB gzipped; most other pages load on demand | Checked by running the build |
| Accessibility | Lighthouse 100 on public pages | Reported. Not a full accessibility audit |
| Best practices | Lighthouse 100 on public pages | Reported |
| Mobile first | No sideways scrolling at 320 and 375 px, tap targets at least 36 px | Reported |
| Secure sign-in and role-based access | Hashed passwords, signed tokens, role checks on protected routes, rate limits | Checked in the code and by calling the API |
| Encrypted data | Passwords are hashed and ID documents are encrypted (AES-256-GCM) before they are stored. Encrypted traffic depends on the hosting provider's HTTPS | Storage checked by automated tests. HTTPS not checked, because nothing is deployed yet |
| Many cities | City is data, not code. A new city needs no release | Checked in the code |
| Automated tests | 77 of 77 pass | Checked by running `npm test` |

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
- Admins can judge an ID from the uploaded document. The app does not check it with an outside service.
- One booking takes one bed.
- Owners keep move-outs up to date, because occupancy depends on it.
- One currency is enough. The app shows amounts in rupees (₹).

## 10. Known gaps in this version

- Listings, users and complaints load all at once, without paging.
- Owners cannot unlist or delete a property.
- Changing a password does not sign out other devices.
- Terms of Use and Privacy Policy are named in the footer but have no pages yet.

## 11. Phase 2

- Property photos
- Privacy and Terms pages
- Unlisting a property
- Deleting an account
- Rejection notes from the owner on a booking
- Paging on Explore Spaces
- A custom domain with authenticated email sending (SPF and DKIM)
- Monitoring: Sentry for errors and an uptime check
- Paid hosting, so the API does not sleep

The brief also lists longer-term ideas: online rent payments and split bills, a mobile app, AI roommate recommendations, virtual tours, and community events and chat.
