# Testing checklist

## Automated tests

Run `npm test` inside `backend`.

The five included tests check valid/normalized user details, validation boundaries, password requirements, rating and ID validation, and salted password hashing/verification. All five passed in the preparation environment. Backend JavaScript syntax checks passed. Frontend syntax was checked using a local TypeScript parser. The npm registry was unreachable and PostgreSQL was not available in that environment, so dependency installation, the actual Vite build, database setup and end-to-end browser testing have not been verified.

## Manual checks to run locally

| Test | Expected result |
| --- | --- |
| Admin login with demo account | Dashboard shows 3 users, 2 stores, 1 rating on fresh database |
| Add a valid user and store | New records appear; dashboard counts increase |
| Add a store owner and assign a store | Owner can view the assigned store |
| Enter name shorter than 20 characters | Form/request rejected |
| Enter name longer than 60 characters or address longer than 400 characters | Form/request rejected or input limited |
| Enter incorrect email or weak password | Form/request rejected |
| Duplicate account email | Error displayed; no duplicate user created |
| Filter and sort admin user list | Name, email, address and role filters work; header clicks toggle sorting |
| View owner details from admin account | Owner's store average is shown |
| Normal-user signup and login | Browse stores page opens |
| Search stores by name and address | Matching results displayed |
| Submit rating of 5 for an unrated store | Personal rating and overall rating update; rating count increases |
| Modify existing rating to 2 | Rating changes; rating count stays unchanged |
| Send rating outside 1–5 via API | HTTP 400 response |
| Owner login | Assigned store average and list of customers displayed |
| Owner without a linked store | No-store-assigned message displayed |
| Normal user requests admin endpoint | HTTP 403 response |
| Change password, log out and log in with new password | New password works; old password fails |
| Log out and access protected endpoint | HTTP 401 response |
| Reload page while logged in | Session and appropriate dashboard restored |

Use a fresh test database for the starting counts. If testing the password change with the demo account, change it back to `Demo@123` afterward if the demo credentials are needed again.
