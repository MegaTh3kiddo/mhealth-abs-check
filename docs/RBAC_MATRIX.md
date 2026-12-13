# Role & Permission Matrix (RBAC)

| Permission Code | Super Admin | Journal/Conf Admin | Editor-in-Chief | Associate Editor | Technical Editor | Reviewer | Author |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| `system:manage` | Yes | - | - | - | - | - | - |
| `rbac:manage` | Yes | - | - | - | - | - | - |
| `audit:read` | Yes | Yes | - | - | - | - | - |
| `tenant:manage` | Yes | Yes | - | - | - | - | - |
| `users:manage` | Yes | Yes | - | - | - | - | - |
| `forms:manage` | Yes | Yes | Yes | - | - | - | - |
| `templates:manage` | Yes | Yes | - | - | - | - | - |
| `reports:view` | Yes | Yes | Yes | Yes | - | - | - |
| `article:create` | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| `article:view_all` | Yes | Yes | Yes | - | Yes | - | - |
| `article:view_assigned` | - | - | Yes | Yes | Yes | Yes | - |
| `article:assign_editor` | Yes | Yes | Yes | - | - | - | - |
| `article:technical_check` | Yes | Yes | Yes | - | Yes | - | - |
| `article:decide` | Yes | - | Yes | - | - | - | - |
| `review:invite` | Yes | Yes | Yes | Yes | - | - | - |
| `review:submit` | - | - | - | - | - | Yes | - |
| `ai:use` | Yes | Yes | Yes | Yes | - | - | - |

Permissions are stored dynamically in PostgreSQL (`Role`, `Permission`, `RolePermission`, `UserRole`) and can be edited from the Admin RBAC panel.
