import { CommonModule } from '@angular/common';
import { Component, Inject, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatDivider } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { firstValueFrom } from 'rxjs';
import { SeguimientoProductoEvidenciaRequest } from '../../../models/requests/seguimento/SeguimientoProductoEvidenciaRequest';
import { LoadingService } from '../../../services/loading.service';
import { SeguimientoService } from '../../../services/seguimiento.service';

@Component({
  selector: 'app-factura-modal',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatDivider,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule
  ],
  templateUrl: './factura-modal.component.html',
  styleUrl: './factura-modal.component.css'
})
export class FacturaModalComponent {
  private fb = inject(FormBuilder);
  private seguimientoService = inject(SeguimientoService);
  private loadingService = inject(LoadingService);

  facturaForm = this.fb.group({
    nombreDocumento: ['', [Validators.required, Validators.maxLength(150), Validators.pattern(/\S/)]],
    documento: [null as File | null, Validators.required]
  });

  constructor(
    private dialogRef: MatDialogRef<FacturaModalComponent>,
    @Inject(MAT_DIALOG_DATA) private data: { idReporteServicio: number }
  ) { }

  onDocumentoSeleccionado(event: Event): void {
    const input = event.target as HTMLInputElement;
    const documento = input.files?.[0] ?? null;
    this.facturaForm.controls.documento.setValue(documento);
    this.facturaForm.controls.documento.markAsTouched();
  }

  async guardarFactura(): Promise<void> {
    if (this.facturaForm.invalid) {
      this.facturaForm.markAllAsTouched();
      return;
    }

    const { nombreDocumento, documento } = this.facturaForm.getRawValue();
    const nombre = nombreDocumento?.trim();
    if (!nombre || !documento) {
      this.facturaForm.markAllAsTouched();
      return;
    }

    this.loadingService.showLoading('Agregar factura', 'Subiendo documento...');
    try {
      const request: SeguimientoProductoEvidenciaRequest = {
        seguimiento: nombre,
        idReporteServicio: this.data.idReporteServicio,
        productos: [],
        evidencias: [{
          nombre,
          extension: this.obtenerExtension(documento.name),
          tamanio: documento.size,
          base64: await this.convertirABase64(documento)
        }],
        descripcionProximaVisita: ''
      };

      const response = await firstValueFrom(
        this.seguimientoService.AdjuntosFacturas(request)
      );
      this.loadingService.close();

      if (!response.success) {
        this.loadingService.showError('No se pudo agregar la factura', response.message);
        return;
      }

      this.loadingService.showSuccess('Factura agregada', 'El documento se guardó correctamente.');
      this.dialogRef.close(true);
    } catch (error) {
      this.loadingService.close();
      this.loadingService.showError('Error al subir la factura', this.getErrorMessage(error));
    }
  }

  private convertirABase64(documento: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const resultado = reader.result;
        if (typeof resultado !== 'string') {
          reject(new Error('No se pudo leer el documento seleccionado.'));
          return;
        }
        const base64 = resultado.split(',')[1];
        if (base64 === undefined) {
          reject(new Error('No se pudo leer el documento seleccionado.'));
          return;
        }
        resolve(base64);
      };
      reader.onerror = () => reject(new Error('No se pudo leer el documento seleccionado.'));
      reader.readAsDataURL(documento);
    });
  }

  private obtenerExtension(nombre: string): string {
    return nombre.split('.').pop()?.toLowerCase() ?? '';
  }

  private getErrorMessage(error: unknown): string {
    if (typeof error === 'object' && error !== null && 'error' in error) {
      const apiError = error.error;
      if (typeof apiError === 'object' && apiError !== null
        && 'message' in apiError && typeof apiError.message === 'string') {
        return apiError.message;
      }
    }

    return error instanceof Error ? error.message : 'Ocurrió un error desconocido.';
  }
}
