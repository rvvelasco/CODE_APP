-- CreateTable
CREATE TABLE "Usuario" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "nombre" TEXT,
    "documento" TEXT,
    "telefono" TEXT,
    "plan" TEXT NOT NULL DEFAULT 'GRATIS',
    "rol" TEXT NOT NULL DEFAULT 'USUARIO',
    "codigoQr" TEXT NOT NULL,
    "puntosDeuda" INTEGER NOT NULL DEFAULT 0,
    "aceptaMarketing" BOOLEAN NOT NULL DEFAULT false,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CodigoLogin" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "codigoHash" TEXT NOT NULL,
    "expiraEn" TIMESTAMP(3) NOT NULL,
    "intentos" INTEGER NOT NULL DEFAULT 0,
    "usadoEn" TIMESTAMP(3),
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CodigoLogin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sesion" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiraEn" TIMESTAMP(3) NOT NULL,
    "ultimoUsoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Sesion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Dispositivo" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "expoPushToken" TEXT NOT NULL,
    "plataforma" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Dispositivo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Configuracion" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "datos" JSONB NOT NULL,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Configuracion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LotePuntos" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "origen" TEXT NOT NULL,
    "referencia" TEXT NOT NULL,
    "puntos" INTEGER NOT NULL,
    "restantes" INTEGER NOT NULL,
    "vencidos" INTEGER NOT NULL DEFAULT 0,
    "disponibleDesde" TIMESTAMP(3) NOT NULL,
    "venceEn" TIMESTAMP(3),
    "anulado" BOOLEAN NOT NULL DEFAULT false,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LotePuntos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MovimientoPuntos" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "puntos" INTEGER NOT NULL,
    "descripcion" TEXT NOT NULL,
    "loteId" TEXT,
    "canjeId" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MovimientoPuntos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Premio" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "costoPuntos" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "valor" DECIMAL(12,2),
    "imagenUrl" TEXT,
    "soloPremium" BOOLEAN NOT NULL DEFAULT false,
    "stock" INTEGER,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Premio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Canje" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "premioId" TEXT NOT NULL,
    "puntos" INTEGER NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'EMITIDO',
    "venceEn" TIMESTAMP(3) NOT NULL,
    "usadoEn" TIMESTAMP(3),
    "usadoDonde" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Canje_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CanjeConsumo" (
    "id" TEXT NOT NULL,
    "canjeId" TEXT NOT NULL,
    "loteId" TEXT NOT NULL,
    "puntos" INTEGER NOT NULL,

    CONSTRAINT "CanjeConsumo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pedido" (
    "id" TEXT NOT NULL,
    "tnId" TEXT NOT NULL,
    "numero" INTEGER,
    "email" TEXT,
    "documento" TEXT,
    "nombreCliente" TEXT,
    "total" DECIMAL(14,2) NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "estado" TEXT NOT NULL,
    "tnEstado" TEXT,
    "tnEstadoPago" TEXT,
    "tnEstadoEnvio" TEXT,
    "pagadoEn" TIMESTAMP(3),
    "despachadoEn" TIMESTAMP(3),
    "canceladoEn" TIMESTAMP(3),
    "urlSeguimiento" TEXT,
    "usuarioId" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pedido_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VentaLocal" (
    "id" TEXT NOT NULL,
    "ventaId" TEXT NOT NULL,
    "local" TEXT,
    "documento" TEXT,
    "total" DECIMAL(14,2) NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "anulada" BOOLEAN NOT NULL DEFAULT false,
    "usuarioId" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VentaLocal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventoRecibido" (
    "id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "datos" JSONB NOT NULL,
    "recibidoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "procesadoEn" TIMESTAMP(3),
    "error" TEXT,

    CONSTRAINT "EventoRecibido_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Deseo" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT,
    "titulo" TEXT NOT NULL,
    "descripcion" TEXT,
    "urlReferencia" TEXT,
    "estado" TEXT NOT NULL DEFAULT 'NUEVO',
    "votos" INTEGER NOT NULL DEFAULT 0,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Deseo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeseoVoto" (
    "deseoId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeseoVoto_pkey" PRIMARY KEY ("deseoId","usuarioId")
);

-- CreateTable
CREATE TABLE "Auditoria" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT,
    "accion" TEXT NOT NULL,
    "detalle" JSONB,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_documento_key" ON "Usuario"("documento");

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_codigoQr_key" ON "Usuario"("codigoQr");

-- CreateIndex
CREATE INDEX "CodigoLogin_email_creadoEn_idx" ON "CodigoLogin"("email", "creadoEn");

-- CreateIndex
CREATE UNIQUE INDEX "Sesion_tokenHash_key" ON "Sesion"("tokenHash");

-- CreateIndex
CREATE INDEX "Sesion_usuarioId_idx" ON "Sesion"("usuarioId");

-- CreateIndex
CREATE UNIQUE INDEX "Dispositivo_expoPushToken_key" ON "Dispositivo"("expoPushToken");

-- CreateIndex
CREATE INDEX "Dispositivo_usuarioId_idx" ON "Dispositivo"("usuarioId");

-- CreateIndex
CREATE INDEX "LotePuntos_usuarioId_disponibleDesde_idx" ON "LotePuntos"("usuarioId", "disponibleDesde");

-- CreateIndex
CREATE INDEX "LotePuntos_venceEn_idx" ON "LotePuntos"("venceEn");

-- CreateIndex
CREATE UNIQUE INDEX "LotePuntos_origen_referencia_key" ON "LotePuntos"("origen", "referencia");

-- CreateIndex
CREATE INDEX "MovimientoPuntos_usuarioId_creadoEn_idx" ON "MovimientoPuntos"("usuarioId", "creadoEn");

-- CreateIndex
CREATE UNIQUE INDEX "Canje_codigo_key" ON "Canje"("codigo");

-- CreateIndex
CREATE INDEX "Canje_usuarioId_creadoEn_idx" ON "Canje"("usuarioId", "creadoEn");

-- CreateIndex
CREATE INDEX "Canje_estado_venceEn_idx" ON "Canje"("estado", "venceEn");

-- CreateIndex
CREATE INDEX "CanjeConsumo_canjeId_idx" ON "CanjeConsumo"("canjeId");

-- CreateIndex
CREATE UNIQUE INDEX "Pedido_tnId_key" ON "Pedido"("tnId");

-- CreateIndex
CREATE INDEX "Pedido_email_idx" ON "Pedido"("email");

-- CreateIndex
CREATE INDEX "Pedido_usuarioId_fecha_idx" ON "Pedido"("usuarioId", "fecha");

-- CreateIndex
CREATE UNIQUE INDEX "VentaLocal_ventaId_key" ON "VentaLocal"("ventaId");

-- CreateIndex
CREATE INDEX "VentaLocal_usuarioId_idx" ON "VentaLocal"("usuarioId");

-- CreateIndex
CREATE INDEX "Deseo_votos_idx" ON "Deseo"("votos");

-- CreateIndex
CREATE INDEX "Deseo_creadoEn_idx" ON "Deseo"("creadoEn");

-- CreateIndex
CREATE INDEX "Auditoria_creadoEn_idx" ON "Auditoria"("creadoEn");

-- AddForeignKey
ALTER TABLE "Sesion" ADD CONSTRAINT "Sesion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Dispositivo" ADD CONSTRAINT "Dispositivo_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LotePuntos" ADD CONSTRAINT "LotePuntos_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MovimientoPuntos" ADD CONSTRAINT "MovimientoPuntos_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Canje" ADD CONSTRAINT "Canje_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Canje" ADD CONSTRAINT "Canje_premioId_fkey" FOREIGN KEY ("premioId") REFERENCES "Premio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CanjeConsumo" ADD CONSTRAINT "CanjeConsumo_canjeId_fkey" FOREIGN KEY ("canjeId") REFERENCES "Canje"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CanjeConsumo" ADD CONSTRAINT "CanjeConsumo_loteId_fkey" FOREIGN KEY ("loteId") REFERENCES "LotePuntos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pedido" ADD CONSTRAINT "Pedido_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VentaLocal" ADD CONSTRAINT "VentaLocal_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deseo" ADD CONSTRAINT "Deseo_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeseoVoto" ADD CONSTRAINT "DeseoVoto_deseoId_fkey" FOREIGN KEY ("deseoId") REFERENCES "Deseo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeseoVoto" ADD CONSTRAINT "DeseoVoto_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;
