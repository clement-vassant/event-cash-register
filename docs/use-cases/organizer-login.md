# Organizer login

Not a use case class of its own: the organizer session guards every organizer screen and write. The organizer logs in with the single password `ORGANIZER_PASSWORD` and holds a session token (a JWT with the `ORGANIZER` scope whose subject is their `OrganizationId`, valid 12 hours). What happens without a valid session is in [Common behaviours](common-behaviours.md).

```gherkin
Feature: Log in as the organizer

  Rule: The organizer password opens the admin for 12 hours

    Example: The right password opens « Mes événements »
      Given the organizer is on the login page
      When they log in with the organizer password
      Then they are on « Mes événements », with « Se déconnecter »
      And their session lasts 12 hours

  Rule: A wrong password is refused

    Example: The organizer types a wrong password
      Given the organizer is on the login page
      When they log in with a wrong password
      Then they read « Mot de passe incorrect »
      And the password is emptied
      And they are still on the login page

  Rule: Only an unexpired organizer session token signed by the app is accepted

    Scenario Outline: A session token that is refused
      Given a session token that is <flaw>
      When it reaches the API
      Then the API refuses it

      Examples:
        | flaw                              |
        | expired                           |
        | tampered with                     |
        | signed by someone else            |
        | without the `ORGANIZER` scope     |
        | without an expiry                 |
        | malformed                         |

  Rule: Logging out ends the session

    Example: The organizer logs out
      Given the organizer is logged in
      When they choose « Se déconnecter »
      Then they are on the login page
      And the page of « Fête du village » asks for the password again
```
