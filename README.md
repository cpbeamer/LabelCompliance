# Specialty Food Label & Compliance Agent

FDA/USDA-compliant food label generation and product registration system for small food producers.

## Features

- **Recipe Management**: Upload and parse recipes into structured ingredients
- **Nutrition Analysis**: Calculate FDA-compliant nutrition facts panels using USDA nutrient databases
- **Allergen Detection**: Automatic detection and declaration of top-9 allergens
- **Compliance Verification**: Automated CFR 21 Part 101 compliance checking
- **Label Generation**: Generate FDA-style nutrition facts panels and complete labels (SVG/PDF)
- **Registration Filing**: Simulate FDA FURLS/USDA FSIS product registrations
- **Audit Trail**: Immutable audit logging for compliance evidence

## Tech Stack

- **Frontend**: Next.js 14, React 18, TypeScript, Tailwind CSS
- **Backend**: Fastify, Node.js, TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **Queue**: Redis + BullMQ for async jobs
- **Auth**: JWT with role-based access control (RBAC)

## Prerequisites

- Node.js 18+
- pnpm 8+
- Docker & Docker Compose
- PostgreSQL 16+ (or use Docker)
- Redis 7+ (or use Docker)

## Installation

1. Clone the repository
```bash
git clone <repository-url>
cd LabelCompliance
```

2. Install dependencies
```bash
pnpm install
```

3. Start infrastructure services
```bash
docker-compose up -d
```

4. Set up environment variables
```bash
# Copy example env files
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env

# Update DATABASE_URL and other variables as needed
```

5. Run database migrations
```bash
pnpm --filter database db:generate
pnpm --filter database db:push
```

6. Seed the database
```bash
pnpm --filter database db:seed
```

7. Start development servers
```bash
pnpm dev
```

The application will be available at:
- Frontend: http://localhost:3000
- API: http://localhost:3001
- Database Studio: `pnpm --filter database db:studio`

## Test Accounts

After seeding, you can login with:
- **Producer**: producer@artisanfoods.com / password123
- **QA Consultant**: qa@artisanfoods.com / password123

## Project Structure

```
label-compliance/
├── apps/
│   ├── web/          # Next.js frontend application
│   └── api/          # Fastify backend API
├── packages/
│   ├── database/     # Prisma schema and migrations
│   ├── shared/       # Shared types, schemas, and utilities
│   └── compliance-engine/  # CFR 21 compliance rules
├── docker-compose.yml
└── package.json
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new organization and user
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user
- `POST /api/auth/refresh` - Refresh JWT token

### Recipes
- `GET /api/recipes` - List recipes
- `GET /api/recipes/:id` - Get recipe details
- `POST /api/recipes` - Create recipe
- `PUT /api/recipes/:id` - Update recipe
- `DELETE /api/recipes/:id` - Delete recipe
- `POST /api/recipes/import` - Import recipe from file

### Nutrition
- `POST /api/nutrition/calculate` - Calculate nutrition panel
- `GET /api/nutrition/recipe/:recipeId` - Get nutrition panels for recipe
- `GET /api/nutrition/:id` - Get nutrition panel details

### Labels
- `POST /api/labels/generate` - Generate label
- `GET /api/labels` - List labels
- `GET /api/labels/:id` - Get label details
- `POST /api/labels/:id/approve` - Approve label (QA role)

### Compliance
- `POST /api/compliance/check` - Run compliance check
- `POST /api/compliance/allergens/check` - Check for allergens
- `GET /api/compliance/history` - Get compliance history

### Registrations
- `POST /api/registrations/submit` - Submit registration
- `GET /api/registrations` - List registrations
- `GET /api/registrations/:id` - Get registration details
- `GET /api/registrations/:id/status` - Check registration status

### Audit
- `GET /api/audit` - Get audit logs
- `GET /api/audit/:entityType/:entityId` - Get logs for entity
- `GET /api/audit/export` - Export audit evidence pack

## User Roles

- **PRODUCER**: Can create recipes, generate labels, submit registrations
- **QA_CONSULTANT**: Can approve labels, run compliance checks
- **AUDITOR**: Can view all data, export audit logs
- **ADMIN**: Full system access

## Compliance Rules

The system checks for CFR 21 Part 101 compliance including:
- Serving size declaration (metric and US customary)
- Net quantity statement formatting
- Ingredient list in descending order by weight
- Major allergen declarations
- Required nutrients in nutrition facts panel
- Contact information requirements

## Development

### Running Tests
```bash
pnpm test
```

### Building for Production
```bash
pnpm build
```

### Database Management
```bash
# View database in Prisma Studio
pnpm --filter database db:studio

# Create migration
pnpm --filter database db:migrate

# Reset database
pnpm --filter database prisma migrate reset
```

## Production Deployment

1. Build containers
```bash
docker build -t label-compliance-web ./apps/web
docker build -t label-compliance-api ./apps/api
```

2. Set production environment variables
3. Run database migrations
4. Deploy using your preferred platform (AWS, GCP, Azure, etc.)

## License

MIT

## Support

For issues and questions, please open a GitHub issue.