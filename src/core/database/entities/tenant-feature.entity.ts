import { Entity, PrimaryColumn, CreateDateColumn } from 'typeorm';

@Entity('tenant_features')
export class TenantFeature {
  // Isme sirf feature ka code save karenge (jaise 'TRANSPORT')
  @PrimaryColumn()
  code: string;

  @CreateDateColumn({ type: 'timestamptz' })
  assignedAt: Date;
}
