import { UtilidadesService } from './../../../../services/utilidades.service';
import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginator, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { IconsModule } from '../../../../icons/icons.module';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { BusquedaGenericoRequest } from '../../../../models/requests/BusquedaGenericoRequest';
import { ReporteServicioService } from '../../../../services/reporte-servicio.service';
import { MatDivider } from '@angular/material/divider';
import { LoadingService } from '../../../../services/loading.service';
import { SweetService } from '../../../../core/services/sweet.service';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { BusquedaFiltrosRequest } from '../../../../models/requests/reporte-solicitud/BusquedaFiltrosRequest';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { BusquedaReporteFiltrosServicioRequest } from '../../../../models/requests/reporte-solicitud/BusquedaReporteFiltrosServicioRequest';

const FILTROS_SEGUIMENTO_STORAGE_KEY = 'listaSeguimentos.filtrosAplicados';

@Component({
  selector: 'app-lista-seguimentos',
  standalone: true,
  imports: [
    MatCardModule,
    MatTableModule,
    CommonModule,
    MatPaginatorModule,
    MatIconModule,
    IconsModule,
    MatButtonModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatSelectModule,
    MatInputModule
  ],
  templateUrl: './lista-seguimentos.component.html',
  styleUrl: './lista-seguimentos.component.css'
})
export class ListaSeguimentosComponent implements OnInit {
  displayedColumns: string[] = [
    'id',
    'facturas',
    'catSolicitud',
    'cliente',
    'totalGasto',
    'total',
    'titulo',
    'fechaCreacion',
    'fechaInicio',
    'estatus',
    'acciones'
    // 'IdCatSolicitud',
    // 'IdUsuarioCreacion',
    // 'IdCliente',
    // 'Descripcion',
    // 'fechaModificacion',
    // 'IdCatEstatus',
    // 'Accesorios',
    // 'servicioPreventivo',
    // 'servicioCorrectivo',
    // 'ObservacionesRecomendaciones',
    // 'usuarioEncargado',
    // 'usuarioCreacion',
    // 'usuarioTecnico',
  ];

  dataSource = new MatTableDataSource<any>([]);

  router = inject(Router);
  reporteServicioService = inject(ReporteServicioService);
  private swalLoading = inject(LoadingService);
  private sweet = inject(SweetService);
  utilidadesService = inject(UtilidadesService);

  length = 0; // Total de elementos
  pageSize = 100; // Elementos por página
  pageSizeOptions: number[] = [100];
  pageNumber: number = 1; // Número de página ingresado

  filtroForm: FormGroup = new FormGroup({});
  private filtrosAplicados: BusquedaFiltrosRequest | null = null;

  listaEstatus = [
    { id: 3, nombre: 'En Seguimento' },
    { id: 4, nombre: 'Facturado' },
    { id: 5, nombre: 'Terminado' },
    { id: 7, nombre: 'Espera de OC' },
    { id: 8, nombre: 'Cotizado' },
    { id: 9, nombre: 'Autorizado' },
    { id: 10, nombre: 'Trabajo No Realizado' },
    { id: 11, nombre: 'Pagado' },
    { id: 12, nombre: 'No Pagado' },
  ];

  listaTipoActividad = [
    { id: 1, nombre: 'Servicio' },
    { id: 2, nombre: 'Proyecto' },
    { id: 3, nombre: 'Cotización' }
  ];

  visualizardelete: boolean = false;

  constructor(private fb: FormBuilder) { }

  ngOnInit(): void {
    this.filtroForm = this.fb.group({
      cliente: [''],
      fechaInicio: [null],
      fechaFin: [null],
      estatus: [''],
      tipoSolicitud: ['']
    });

    const filtrosGuardados = sessionStorage.getItem(FILTROS_SEGUIMENTO_STORAGE_KEY);
    if (filtrosGuardados) {
      sessionStorage.removeItem(FILTROS_SEGUIMENTO_STORAGE_KEY);
      try {
        const filtros = JSON.parse(filtrosGuardados) as Partial<BusquedaFiltrosRequest>;
        this.filtroForm.patchValue({
          cliente: filtros.cliente ?? '',
          fechaInicio: this.restaurarFecha(filtros.fechaInicio),
          fechaFin: this.restaurarFecha(filtros.fechaFin),
          estatus: filtros.estatus ?? '',
          tipoSolicitud: filtros.tipoSolicitud ?? ''
        });
        this.filtrosAplicados = this.obtenerFiltrosFormulario();
        this.busquedaSeguimentosFiltros(this.filtrosAplicados);
      } catch (error) {
        console.error('Error al restaurar filtros de seguimentos', error);
        this.busquedaSeguimentoActivo('', 1, this.pageSize);
      }
    } else {
      this.busquedaSeguimentoActivo('', 1, this.pageSize);
    }

     const data = localStorage.getItem("data");
     if(data === "1"){
      this.visualizardelete = true;
     }
  }

  fnAgregarSeguimento(id: number) {
    if (this.filtrosAplicados) {
      sessionStorage.setItem(FILTROS_SEGUIMENTO_STORAGE_KEY, JSON.stringify(this.filtrosAplicados));
    } else {
      sessionStorage.removeItem(FILTROS_SEGUIMENTO_STORAGE_KEY);
    }
    this.router.navigate(['admin/seguimentos/seguimento', id]);
  }

  busquedaSolicitudesPage(event: PageEvent) {
    try {
      this.pageNumber = event.pageIndex + 1;
      this.pageSize = event.pageSize;
      const request: BusquedaGenericoRequest = {
        busqueda: '',
        numeroPagina: this.pageNumber,
        cantidadPorPagina: this.pageSize,
      };

      this.actualizarTotalSeguimentoActivo(request);
      this.swalLoading.showLoading();
      this.reporteServicioService.BusquedaSeguimentoActivo(request).subscribe({
        next: (response) => {
          this.dataSource.data = response.data;
          this.length = response.data?.totalSolicitudes ?? this.length;
          this.swalLoading.close();
        },
        error: (err) => {
          console.error('Error al cargar lista de seguimento', err);
          this.swalLoading.close();
        }
      });
    }
    catch (ex) {
      console.error(ex);
      this.swalLoading.close();
    }
  }

  selectedRowIndex: number | null = null;

  onRowClicked(row: any): void {
    this.selectedRowIndex = row.id;
  }

  async fnEliminarSeguimento(id: number) {
    try {
      const result = await this.sweet.showSwalQuestion(
        'Eliminar seguimiento',
        '¿Deseas cancelar este servicio?'
      );

      if (result.isConfirmed) {
        this.swalLoading.showLoading('Cancelar servicio', 'Procesando...');
        this.reporteServicioService.CancelarServicio(id).subscribe({
          next: (response) => {
            this.swalLoading.close();
            if (response.success) {
              this.sweet.showSwalExito('Cancelado', response.message || 'Servicio cancelado correctamente.');
              this.busquedaSeguimentoActivo('', this.pageNumber, this.pageSize);
            } else {
              this.sweet.showSwalError('Error', response.message || 'No se pudo cancelar el servicio.');
            }
          },
          error: (err) => {
            this.swalLoading.close();
            console.error('Error cancelando seguimiento', err);
            this.sweet.showSwalError('Error', err?.error?.message || 'Ocurrió un error al cancelar el servicio.');
          }
        });
      }
    } catch (error) {
      console.error('Error confirmando eliminación', error);
    }
  }

  busquedaSeguimentoActivo(busqueda: string, numeroPagina: number = 1, cantidadPorPagina: number = 100) {
    try {
      this.swalLoading.showLoading();

      const request: BusquedaGenericoRequest = {
        busqueda: busqueda,
        numeroPagina: numeroPagina,
        cantidadPorPagina: cantidadPorPagina,
      };

      this.actualizarTotalSeguimentoActivo(request);
      this.reporteServicioService.BusquedaSeguimentoActivo(request).subscribe({
        next: (response) => {
          this.dataSource.data = response.data;
          this.length = response.data?.totalSolicitudes ?? this.length;
          this.swalLoading.close();
        },
        error: (err) => {
          console.error('Error al cargar lista de seguimento', err);
          this.swalLoading.close();
        }
      });
    }
    catch (ex) {
      console.error('busquedaSeguimentoActivo', ex);
      this.swalLoading.close();
    }
  }

  private actualizarTotalSeguimentoActivo(request: BusquedaGenericoRequest): void {
    this.reporteServicioService.TotalesSeguimentoActivo(request).subscribe({
      next: (response) => {
        this.length = response.data?.totalSolicitudes ?? this.length;
      },
      error: (err) => {
        console.warn('No se pudo obtener el total de seguimentos', err);
      }
    });
  }

  // Método para obtener el valor de la celda dinámicamente
  getCellValue(element: any, column: string): any {
    return element[column] !== undefined ? element[column] : '';
  }

  // Método para trackBy
  trackByIndex(index: number, item: any): any {
    return index;
  }

  aplicarFiltros() {
    this.filtrosAplicados = this.obtenerFiltrosFormulario();
    this.busquedaSeguimentosFiltros(this.filtrosAplicados);
  }

  private obtenerFiltrosFormulario(): BusquedaFiltrosRequest {
    const { cliente, fechaInicio, fechaFin, estatus, tipoSolicitud } = this.filtroForm.value;

    return {
      cliente: cliente || null,
      fechaInicio: fechaInicio || null,
      fechaFin: fechaFin || null,
      estatus: estatus || null,
      tipoSolicitud: tipoSolicitud || null
    };
  }

  private restaurarFecha(fecha: unknown): Date | null {
    if (!fecha) {
      return null;
    }

    const fechaRestaurada = fecha instanceof Date ? fecha : new Date(String(fecha));
    return Number.isNaN(fechaRestaurada.getTime()) ? null : fechaRestaurada;
  }

  busquedaSeguimentosFiltros(busqueda: any, numeroPagina: number = 1, cantidadPorPagina: number = 100) {
    try {
      const request: BusquedaReporteFiltrosServicioRequest = {
        busqueda: busqueda,
        numeroPagina: numeroPagina,
        cantidadPorPagina: cantidadPorPagina,
      };

      this.swalLoading.showLoading();
      this.reporteServicioService.BusquedaSeguimentoActivoFiltros(request).subscribe({
        next: (response) => {
          //debugger;
          this.dataSource.data = response.data;
          this.length = response.data?.totalSolicitudes ?? (Array.isArray(response.data) ? response.data.length : 0);
          this.swalLoading.close();
        },
        error: (err) => {
          console.error('Error al cargar usuarios', err);
          this.swalLoading.close();
        }
      });
    }
    catch (ex) {
      console.error(ex);
      this.swalLoading.close();
    }
  }

}
