import express, { Request, Response } from "express";
import cors from "cors";
import { InMemoryUserRepository } from "../infra/InMemoryUserRepository";
import { InMemoryTodoRepository } from "../infra/InMemoryTodoRepository";
import { SimpleScheduler } from "../infra/SimpleScheduler";
import { TodoService } from "../core/TodoService";

async function bootstrap() {
  // 1. Wire up dependencies
  const userRepo = new InMemoryUserRepository();
  const todoRepo = new InMemoryTodoRepository();
  const scheduler = new SimpleScheduler(); // Kita biarkan ada, tapi kita pakai setInterval agar lebih pasti jalan
  const todoService = new TodoService(todoRepo, userRepo);

  console.log("Todo Reminder Service - Bootstrap Complete");
  console.log("Repositories and services initialized.");

  // 2. Setup Express
  const app = express();
  app.use(cors());
  app.use(express.json()); // Wajib agar bisa baca body JSON

  // --- ROUTES ---

  // POST /users - Create a new user
  app.post("/users", async (req: Request, res: Response): Promise<any> => {
    try {
      const { name, email } = req.body;
      if (!name || !email) {
        return res.status(400).json({ error: "Name and email are required" });
      }

      // Akses langsung ke userRepo karena TodoService tidak punya method createUser
      // Asumsi: InMemoryUserRepository memiliki method 'create' (standar repository)
      // Jika error merah disini, cek file InMemoryUserRepository.ts dan pastikan ada method create
      const newUser = await (userRepo as any).create({ name, email });
      
      return res.status(201).json(newUser);
    } catch (error: any) {
      return res.status(500).json({ error: error.message || "Internal Server Error" });
    }
  });

  // POST /todos - Create a new todo
  app.post("/todos", async (req: Request, res: Response): Promise<any> => {
    try {
      const { userId, title, description, remindAt } = req.body;
      
      const todo = await todoService.createTodo({
        userId,
        title,
        description,
        // Konversi string tanggal dari JSON ke Object Date
        remindAt: remindAt ? new Date(remindAt) : undefined,
      });

      return res.status(201).json(todo);
    } catch (error: any) {
      if (error.message === "User not found") {
        return res.status(404).json({ error: error.message });
      }
      return res.status(400).json({ error: error.message });
    }
  });

  // GET /todos?userId=... - Get all todos for a user
  app.get("/todos", async (req: Request, res: Response): Promise<any> => {
    try {
      const { userId } = req.query;
      
      if (!userId || typeof userId !== 'string') {
        return res.status(400).json({ error: "Query param 'userId' is required" });
      }

      const todos = await todoService.getTodosByUser(userId);
      return res.json(todos);
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  });

  // PATCH /todos/:id/complete - Mark todo as DONE
  app.patch("/todos/:id/complete", async (req: Request, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      const updatedTodo = await todoService.completeTodo(id);
      return res.json(updatedTodo);
    } catch (error: any) {
      if (error.message === "Todo not found") {
        return res.status(404).json({ error: error.message });
      }
      return res.status(500).json({ error: error.message });
    }
  });

  // --- SCHEDULER SETUP ---
  // Kita menggunakan setInterval manual di sini agar terjamin jalan (sesuai Task 4)
  // Interval: 10 detik (10000 ms)
  console.log("⏰ Starting Reminder Scheduler (Interval: 10s)...");
  
  setInterval(async () => {
    try {
        await todoService.processReminders();
        // Opsional: console.log("Mengecek reminder...");
    } catch (err) {
        console.error("Scheduler error:", err);
    }
  }, 10000);

  // --- START SERVER ---
  const PORT = 3000;
  app.listen(PORT, () => {
    console.log(`🚀 HTTP Server running on http://localhost:${PORT}`);
    console.log(`Try creating a user: POST http://localhost:${PORT}/users`);
  });
}

bootstrap().catch(console.error);