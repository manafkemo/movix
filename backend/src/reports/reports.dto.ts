import { IsDateString, IsIn, IsOptional } from 'class-validator';

export class ReportFilterQueryDto {
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @IsOptional()
  @IsIn(['daily', 'weekly', 'monthly'])
  period?: 'daily' | 'weekly' | 'monthly' = 'daily';
}

export class ExportReportQueryDto extends ReportFilterQueryDto {
  @IsIn(['operational', 'financial', 'drivers'])
  type!: 'operational' | 'financial' | 'drivers';
}
