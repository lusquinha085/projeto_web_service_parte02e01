import { PedidosRepository } from "../repositories/pedidos.repository.js";
import { CriarPedidoDTO } from "../types/pedido.types.js";
import { reservarEstoque } from "../clients/catalogo.client.js";
import { enviarNotificacao } from "../clients/notificacoes.client.js";
import { AppError } from "../errors/app.error.js";

const repository = new PedidosRepository();

export class PedidosService {
  async criarPedido(dados: CriarPedidoDTO, correlationId: string) {
    const { produtoId, quantidade, clienteEmail } = dados;

    if (!produtoId || !quantidade || !clienteEmail) {
      throw new AppError("Dados do pedido são inválidos", 400, "DADOS_INVALIDOS");
    }

    if (quantidade <= 0 || !Number.isInteger(quantidade)) {
      throw new AppError("Quantidade deve ser um inteiro maior que zero", 400, "DADOS_INVALIDOS");
    }

    // 1. Dependência Crítica: Catálogo
    console.log(
      JSON.stringify({
        service: "pedidos",
        correlationId,
        action: "reservar_estoque",
        produtoId,
        quantidade,
        status: "iniciando"
      })
    );

    const reserva = await reservarEstoque(produtoId, quantidade, correlationId);
    const precoUnitario = Number(reserva.precoUnitario);
    const total = Number((precoUnitario * quantidade).toFixed(2));

    // 2. Persiste pedido após reserva confirmada
    const pedidoCriado = await repository.criar({
      produtoId: reserva.produtoId,
      quantidade,
      clienteEmail,
      precoUnitario,
      total
    });

    // 3. Dependência Secundária: Notificações (não desfaz pedido em caso de falha)
    const notificacaoEnviada = await enviarNotificacao(pedidoCriado.id, clienteEmail, correlationId);
    const notificacaoStatus = notificacaoEnviada ? "enviada" : "pendente";

    const pedidoFinal = await repository.atualizarStatusNotificacao(pedidoCriado.id, notificacaoStatus);

    console.log(
      JSON.stringify({
        service: "pedidos",
        correlationId,
        action: "criar_pedido",
        pedidoId: pedidoFinal.id,
        notificacaoStatus,
        status: "sucesso"
      })
    );

    return {
      ...pedidoFinal,
      precoUnitario: Number(pedidoFinal.precoUnitario),
      total: Number(pedidoFinal.total)
    };
  }

  async listarTodos() {
    const pedidos = await repository.listar();
    return pedidos.map((p) => ({
      ...p,
      precoUnitario: Number(p.precoUnitario),
      total: Number(p.total)
    }));
  }

  async buscarPorId(id: number) {
    const pedido = await repository.buscarPorId(id);
    if (!pedido) {
      throw new AppError("Pedido não encontrado", 404, "PEDIDO_NAO_ENCONTRADO");
    }
    return {
      ...pedido,
      precoUnitario: Number(pedido.precoUnitario),
      total: Number(pedido.total)
    };
  }
}