import { Request, Response } from "express";
import { NotificacoesService } from "../services/notificacoes.service.js";

const service = new NotificacoesService();

export class NotificacoesController {
  async criar(req: Request, res: Response) {
    const { pedidoId, destino, mensagem } = req.body;
    const correlationId = (req as any).correlationId || "sem-id";

    if (!pedidoId || !destino || !mensagem) {
      console.log(
        JSON.stringify({
          service: "notificacoes",
          correlationId,
          action: "registrar_notificacao",
          status: "erro_validacao"
        })
      );
      return res.status(400).json({
        mensagem: "Dados da notificação são inválidos",
        codigo: "DADOS_INVALIDOS"
      });
    }

    const notificacao = await service.registrar({ pedidoId, destino, mensagem }, correlationId);
    return res.status(201).json(notificacao);
  }

  async listar(req: Request, res: Response) {
    const lista = await service.listarTodas();
    return res.status(200).json(lista);
  }

  async buscarPorId(req: Request, res: Response) {
    const id = Number(req.params.id);
    const notificacao = await service.buscarPorId(id);

    if (!notificacao) {
      return res.status(404).json({
        mensagem: "Notificação não encontrada",
        codigo: "NOTIFICACAO_NAO_ENCONTRADA"
      });
    }

    return res.status(200).json(notificacao);
  }
}