# Entity-Relationship (ER) Diagram

```mermaid
erDiagram
  Organization ||--o{ Tenant : owns
  Tenant ||--o| Journal : specializes
  Tenant ||--o| Conference : specializes
  Tenant ||--o{ Membership : has
  User ||--o{ Membership : joins
  User ||--o{ UserRole : assigned
  Role ||--o{ UserRole : granted
  Tenant ||--o{ UserRole : scopes
  Role ||--o{ RolePermission : has
  Permission ||--o{ RolePermission : granted
  User ||--o{ Session : holds
  User ||--o{ LoginHistory : logs
  User ||--o| ReviewerProfile : has

  Tenant ||--o{ Category : defines
  Tenant ||--o{ Article : hosts
  User ||--o{ Article : submits
  Article ||--o{ ArticleAuthor : lists
  Article ||--o{ ArticleKeyword : tagged
  Keyword ||--o{ ArticleKeyword : links
  Article ||--o{ ArticleVersion : versions
  ArticleVersion ||--o{ ArticleFile : contains
  Article ||--o{ ArticleStatusHistory : tracks

  Article ||--o{ ReviewRound : has
  ReviewRound ||--o{ ReviewerInvitation : sends
  ReviewRound ||--o{ ReviewAssignment : assigns
  ReviewAssignment ||--o| Review : produces
  ReviewForm ||--o{ ReviewQuestion : defines
  Review ||--o{ ReviewAnswer : records
  Article ||--o{ EditorialDecision : receives
  Article ||--o{ ConflictOfInterest : declares
  Article ||--o{ RevisionRequest : requests
  Article ||--o{ AuthorResponse : answers

  User ||--o{ Notification : receives
  Tenant ||--o{ EmailTemplate : customizes
  Tenant ||--o{ AuditLog : audits
```
