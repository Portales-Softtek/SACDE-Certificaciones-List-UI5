sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageBox",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (Controller, MessageBox, Filter, FilterOperator) {
    "use strict";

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

        /** Acción seleccionada en el menú de una fila. */
        onAccionSeleccionada: function (oEvent) {
            var oItem = oEvent.getParameter("item");
            var oMenuButton = oEvent.getSource().getParent();
            var oCtx = oMenuButton.getBindingContext();
            var oSol = oCtx.getObject();
            var sId = oItem.getId();

            if (sId.indexOf("miVerMotivo") !== -1) {
                this._verMotivo(oSol);
            } else if (sId.indexOf("miCorregir") !== -1) {
                this._navegarAClonacion(oSol, "corregir");
            } else if (sId.indexOf("miClonar") !== -1) {
                this._navegarAClonacion(oSol, "clonar");
            }
        },

        _verMotivo: function (oSol) {
            MessageBox.information(oSol.motivoRechazo || this._texto("sinMotivo"));
        },

        _navegarAClonacion: function (oSol, sAccion) {
            // TODO: cross-app navigation a SACDE-Certificaciones-Solicitud-UI5.
            // Se preparan los datos de clonación para que la app de solicitud los reciba.
            var mDatos = {
                id: oSol.ID,
                ebeln: oSol.ebeln,
                periodoDesde: oSol.periodoDesde,
                periodoHasta: oSol.periodoHasta,
                identificacion: oSol.numero || "",
                referencia: "",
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

            try {
                sessionStorage.setItem("hes_clonacion", JSON.stringify(mDatos));
            } catch (e) {
                // Ignorar errores de sessionStorage (modo privado, etc.)
            }

            MessageBox.information(
                this._texto("navegacionCrossApp").replace("{0}", sAccion),
                {
                    onClose: function () {
                        // URL relativa al mismo dominio/approuter. Ajustar en el despliegue real.
                        window.open("../SACDE-Certificaciones-Solicitud-UI5/webapp/index.html", "_blank");
                    }
                }
            );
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
