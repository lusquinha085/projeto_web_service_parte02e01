import { Router } from "express";
import { NotificacoesController } from "../controllers/notificacoes.controller.js";

const router = Router();
const controller = new NotificacoesController();

router.post("/notificacoes", (req, res) => controller.criar(req, res));
router.get("/notificacoes", (req, res) => controller.listar(req, res));
router.get("/notificacoes/:id", (req, res) => controller.buscarPorId(req, res));

export default router;