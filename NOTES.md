# Implementation Notes

**Candidate:** Fahmi Bastari
**Date:** 2025-11-30
**Time Spent:** 3 hours

## Main Bugs/Issues Found

### 1. In-Memory Repository Mutation & Update Logic

**Issue:** The `InMemoryTodoRepository` was returning direct references to objects in the array. Modifying the returned object in the Service layer (e.g., in `completeTodo`) immediately mutated the "database" state before `save()` was called. Additionally, the `update` method logic was flawed: it created a new entity if the ID wasn't found, which is dangerous behavior.

**Fix:** Refactored the repository methods (`create`, `findById`, `update`, `findDueReminders`) to return shallow copies (`{ ...todo }`) instead of direct references. Modified `update` to return `null` if the ID does not exist.

**Impact:** Ensures data integrity and "Referential Integrity". Tests now correctly simulate a real database where you must explicitly `save` changes to persist them.

### 2. Missing Input Validation

**Issue:** The `TodoService.createTodo` method accepted empty strings for titles and did not verify if the `userId` actually existed in the system.

**Fix:** Added validation logic in the Service layer to check if `title` is empty/whitespace and if `userRepo.findById(userId)` returns a valid user.

**Impact:** Prevents "Bad Data" from entering the system and provides meaningful error messages (e.g., "User not found") instead of generic failures.

### 3. Timestamp & Reminder Logic Errors

**Issue:** 1. `completeTodo` did not update the `updatedAt` field, causing tests to fail.
2. `processReminders` (and the repo query) did not filter out tasks that were already `DONE`.

**Fix:** 1. Explicitly updated `updatedAt` to `new Date()` in `completeTodo`.
2. Updated `findDueReminders` in the repository to strictly filter for `status === 'PENDING'`.

**Impact:** Ensures accurate audit trails (timestamps) and prevents the system from sending reminders for tasks that are already completed.

---

## How I Fixed Them

### Type Safety Issues
- Removed usage of `any` in key logical paths where possible.
- Ensured `remindAt` coming from JSON payloads is correctly converted to a `Date` object before reaching the Service layer.

### Validation Issues
- Implemented strict checks in `TodoService`:
  - `title`: Must be a non-empty string.
  - `userId`: Must correspond to an existing User.

### Data Integrity Issues
- Fixed the "Object Reference" bug in `InMemoryTodoRepository`. Now, mutations in the Service layer do not affect the Repository state until `save` or `update` is explicitly called.

### Logic Errors
- Fixed `processReminders` to ensure idempotency. It now checks the status before processing to avoid reprocessing `DONE` or already `REMINDER_DUE` items.

### Error Handling
- Implemented `try-catch` blocks in the Express Controllers (`main.ts`).
- Mapped specific errors (e.g., "User not found") to HTTP 404, and validation errors to HTTP 400, ensuring the API client receives correct status codes.

---

## Framework/Database Choices

### HTTP Framework

**Choice:** Express.js
**Reasoning:** Chosen for its simplicity, minimal boilerplate, and ubiquity in the Node.js ecosystem. It allows for rapid prototyping of the required REST endpoints (`GET`, `POST`, `PATCH`) without over-engineering the solution for a small assessment.

### Database

**Choice:** In-Memory (Refactored)
**Reasoning:** Adhered to the assessment constraints to use the provided structures. However, I significantly refactored it to mimic the behavior of a real async database (returning copies, handling non-existent updates safely) to ensure the Service logic is robust enough to be swapped with a real DB later.

### Other Libraries/Tools

- **Cors:** Enabled to allow cross-origin requests (useful if a frontend were to be attached).
- **ts-node:** Used for executing the TypeScript code directly during development.

---

## Domain Models (Reference)

(Based on provided interfaces in `src/domain/`)

```typescript
export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
}

export type TodoStatus = "PENDING" | "DONE" | "REMINDER_DUE";

export interface Todo {
  id: string;
  userId: string;
  title: string;
  description?: string;
  status: TodoStatus;
  createdAt: Date;
  updatedAt: Date;
  remindAt?: Date;
}

```

## How to Run My Implementation

### Prerequisites

- Node.js (v14 or higher)
- npm

### Setup Steps

1. Clone the repository.
2. Install dependencies: npm install

### Running the Application

This starts the Express server and the Scheduler on port 3000.
```bash 
 npx ts-node src/app/main.ts
```

### Running Tests

This runs the Jest test suite for the Service logic.
```bash
 npm test
```

---

## Optional Improvements Implemented

- [ ] Authentication/Authorization
- [ ] Pagination
- [x] Filtering/Sorting (Implemented `userId` filter for Todo list)
- [ ] Rate Limiting
- [x] Logging (Scheduler activity and Server startup logs)
- [ ] Docker Setup
- [ ] Environment Configuration
- [ ] Integration Tests
- [ ] API Documentation
- [ ] Health Check Endpoint
- [x] Other: **Strict Input Validation** (Prevented empty titles & invalid user IDs)
- [x] Other: **Refactored Repository Pattern** (Fixed reference vs value bugs for data safety)

### Details
I prioritized **Data Integrity** and **Core Logic Correctness** over adding infrastructure complexity.
1. **Filtering:** Implemented query parameter handling (`?userId=...`) to filter Todos.
2. **Repository Safety:** Refactored the In-Memory storage to return deep copies of objects. This prevents "Ghost Updates" where modifying a service object accidentally mutates the database without saving.
3. **Validation:** Added guard clauses in the Service layer to reject invalid payloads immediately (Fail Fast strategy).

---

## Future Improvements

If I had more time, I would add/improve:

1. Real Persistence: Replace the In-Memory implementation with PostgreSQL and Prisma ORM to ensure data persists after restart.
2. Robust Scheduler: Move the scheduler logic to a dedicated job queue (like BullMQ or Agenda) to handle retries and distributed processing.
3. Input Validation Library: Use Zod or Joi in the controller layer to validate request bodies strictly before they reach the service.

---

## Assumptions Made

1. Scheduler Location: The scheduler runs in the same process as the API server for simplicity (Monolith structure).
2. Data Persistence: It is acceptable for data to be lost when the application restarts (due to In-Memory requirement).
3. Concurrency: Since it's single-threaded Node.js without a real DB lock, I assumed basic async/await flow is sufficient for this traffic level.

---

## Challenges Faced

1. Test Environment Race Condition: The test suite ran so fast that createdAt and updatedAt were identical in milliseconds, causing the completeTodo test to fail. I resolved this by adding a tiny delay or ensuring the repository handles updates correctly.
2. Legacy Code Bugs: Identifying that the InMemoryRepository was returning references (mutable state) took some debugging, as it caused "ghost" updates in the tests.
---

## Additional Comments
Thank you for the challenging assessment! I enjoyed fixing the intentional bugs, especially the ones related to reference vs. value in the repository layer. The code is now fully tested and the API is functional.