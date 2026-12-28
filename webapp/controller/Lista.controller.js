sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageBox",
    "sap/m/Button",
    "sap/m/ActionSheet",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (Controller, MessageBox, Button, ActionSheet, Filter, FilterOperator) {
    "use strict";

    /** URL base de la app Solicitud de certificación. Ajustar según despliegue (approuter/Work Zone). */
    var URL_SOLICITUD = "../SACDE-Certificaciones-Solicitud-UI5/webapp/index.html";

    return Controller.extend("sacde.prov.miscertificaciones.controller.Lista", {

        onInit: function () {
            this.getOwnerComponent().getRouter().getRoute("Lista").attachPatternMatched(this._onListaMatched, this);
        },

        _onListaMatched: function () {
            this.onActualizar();
        },

        onActualizar: function () {
            var oTabla = this.byId("tablaSolicitudes");
            if (oTabla) {
                oTabla.getBinding("items").refresh();
            }
        },

        /** Aplica filtros por fecha de prestación, certificación, OC, estado y solicitante. */
        onFiltrar: function () {
            var aFiltros = [];

            var oDrs = this.byId("drsFechaPrestacion");
            var sDesde = oDrs.getFromValue ? oDrs.getFromValue() : "";
            var sHasta = oDrs.getToValue ? oDrs.getToValue() : "";
            if (sDesde) {
                aFiltros.push(new Filter("periodoDesde", FilterOperator.GE, sDesde));
            }
            if (sHasta) {
                aFiltros.push(new Filter("periodoHasta", FilterOperator.LE, sHasta));
            }

            var sCert = this.byId("inpCertificacion").getValue().trim();
            if (sCert) {
                aFiltros.push(new Filter("numero", FilterOperator.Contains, sCert));
            }

            var sOC = this.byId("inpOCLista").getValue().trim();
            if (sOC) {
                aFiltros.push(new Filter("ebeln", FilterOperator.Contains, sOC));
            }

            var sEstado = this.byId("selEstadoLista").getSelectedKey();
            if (sEstado) {
                aFiltros.push(new Filter("estado", FilterOperator.EQ, sEstado));
            }

            var sSolicitante = this.byId("inpSolicitante").getValue().trim();
            if (sSolicitante) {
                aFiltros.push(new Filter("proveedor", FilterOperator.Contains, sSolicitante));
            }

            this.byId("tablaSolicitudes").getBinding("items").filter(aFiltros);
        },

        /** Abre un ActionSheet con las acciones disponibles según el estado de la fila. */
        onAbrirAcciones: function (oEvent) {
            var oBtn = oEvent.getSource();
            var oCtx = oBtn.getBindingContext();
            var oSol = oCtx.getObject();
            var aBotones = [];

            if (oSol.estado === "Borrador") {
                aBotones.push(new Button({
                    text: this._texto("accEditarBorrador"),
                    icon: "sap-icon://edit",
                    press: this._onEditarBorrador.bind(this, oSol)
                }));
            }

            if (oSol.estado === "Rechazada") {
                aBotones.push(new Button({
                    text: this._texto("accVerMotivo"),
                    icon: "sap-icon://message-warning",
                    press: this._onVerMotivo.bind(this, oSol)
                }));
                aBotones.push(new Button({
                    text: this._texto("accCorregir"),
                    icon: "sap-icon://edit",
                    press: this._onCorregir.bind(this, oSol)
                }));
                aBotones.push(new Button({
                    text: this._texto("accClonar"),
                    icon: "sap-icon://copy",
                    press: this._onClonar.bind(this, oSol)
                }));
            }

            if (aBotones.length === 0) {
                aBotones.push(new Button({
                    text: this._texto("accVerDetalle"),
                    icon: "sap-icon://show",
                    press: this._onVerDetalle.bind(this, oSol)
                }));
            }

            var oActionSheet = new ActionSheet({
                placement: "Bottom",
                buttons: aBotones,
                afterClose: function () {
                    oActionSheet.destroy();
                }
            });
            this.getView().addDependent(oActionSheet);
            oActionSheet.openBy(oBtn);
        },

        _onVerMotivo: function (oSol) {
            MessageBox.information(oSol.motivoRechazo || this._texto("sinMotivo"));
        },

        /** Navega a Solicitud-UI5 en modo edición de borrador. */
        _onEditarBorrador: function (oSol) {
            this._abrirSolicitud("#/Editar/" + encodeURIComponent(oSol.ID), null);
        },

        /** Corregir una rechazada = clonar sus datos para crear un nuevo borrador. */
        _onCorregir: function (oSol) {
            this._navegarAClonacion(oSol, "corregir");
        },

        /** Clonar = mismo comportamiento que corregir: copiar datos a un nuevo borrador. */
        _onClonar: function (oSol) {
            this._navegarAClonacion(oSol, "clonar");
        },

        _navegarAClonacion: function (oSol, sAccion) {
            var mDatos = {
                id: oSol.ID,
                ebeln: oSol.ebeln,
                periodoDesde: oSol.periodoDesde,
                periodoHasta: oSol.periodoHasta,
                identificacion: oSol.identificacion || oSol.numero || "",
                referencia: oSol.referencia || "",
                observacion: "",
                accion: sAccion,
                posiciones: (oSol.posiciones || []).map(function (p) {
                    return {
                        ebelp: p.ebelp,
                        textoBreve: p.textoBreve,
                        lineas: (p.lineas || []).map(function (l) {
                            return { lineaServicio: l.lineaServicio, cantidad: Number(l.cantidad) };
                        })
                    };
                })
            };

            this._abrirSolicitud("#/Solicitud", mDatos);
        },

        _onVerDetalle: function (oSol) {
            MessageBox.information(this._texto("detallePendiente").replace("{0}", oSol.numero || oSol.ID));
        },

        /** Abre Solicitud-UI5 pasando datos por sessionStorage (mismo dominio). */
        _abrirSolicitud: function (sHash, mDatos) {
            if (mDatos) {
                try {
                    sessionStorage.setItem("hes_clonacion", JSON.stringify(mDatos));
                } catch (e) {
                    // Ignorar errores de sessionStorage (modo privado, etc.)
                }
            }
            window.open(URL_SOLICITUD + sHash, "_blank");
        },

        /** Formatea el período como dd/MM/yyyy - dd/MM/yyyy. */
        formatPeriodo: function (oSol) {
            if (!oSol) { return ""; }
            var sDesde = oSol.periodoDesde ? this._formatearFecha(oSol.periodoDesde) : "";
            var sHasta = oSol.periodoHasta ? this._formatearFecha(oSol.periodoHasta) : "";
            if (sDesde && sHasta) { return sDesde + " - " + sHasta; }
            return sDesde || sHasta || "—";
        },

        /** Devuelve el primer nº de HES encontrado o —. */
        formatNroHES: function (aPosiciones) {
            if (!aPosiciones) { return "—"; }
            for (var i = 0; i < aPosiciones.length; i++) {
                if (aPosiciones[i].nroHES) { return aPosiciones[i].nroHES; }
            }
            return "—";
        },

        /** Suma los importes de todas las líneas de todas las posiciones. */
        formatMontoTotal: function (aPosiciones) {
            var nTotal = 0;
            if (aPosiciones) {
                aPosiciones.forEach(function (p) {
                    (p.lineas || []).forEach(function (l) {
                        nTotal += Number(l.importe || l.cantidad * l.precioUnitario || 0);
                    });
                });
            }
            return nTotal.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        },

        _formatearFecha: function (vFecha) {
            if (!vFecha) { return ""; }
            var oFecha = vFecha instanceof Date ? vFecha : new Date(vFecha);
            if (isNaN(oFecha.getTime())) { return String(vFecha); }
            var d = oFecha.getDate();
            var m = oFecha.getMonth() + 1;
            var y = oFecha.getFullYear();
            return (d < 10 ? "0" + d : d) + "/" + (m < 10 ? "0" + m : m) + "/" + y;
        },

        onExportar: function () {
            MessageBox.information(this._texto("exportarPendiente"));
        },

        onConfigurar: function () {
            MessageBox.information(this._texto("configurarPendiente"));
        },

        _texto: function (sKey) {
            return this.getView().getModel("i18n").getResourceBundle().getText(sKey);
        }
    });
});
