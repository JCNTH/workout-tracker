'use client';

import { useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  Camera, 
  Upload, 
  Trash2, 
  ChevronLeft, 
  Loader2,
  Calendar,
  Scale,
  ImageIcon
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { 
  useProgressPhotos, 
  useUploadProgressPhoto,
  useDeleteProgressPhoto,
  isMonthlyPhotoDue,
  type ProgressPhoto 
} from '@/hooks/progress/useProgressPhotos';

const PHOTO_TYPES = [
  { value: 'front', label: 'Front' },
  { value: 'back', label: 'Back' },
  { value: 'side_left', label: 'Left Side' },
  { value: 'side_right', label: 'Right Side' },
  { value: 'flexing', label: 'Flexing' },
] as const;

export default function ProgressPhotosPage() {
  const { data: photos, isLoading } = useProgressPhotos();
  const uploadMutation = useUploadProgressPhoto();
  const deleteMutation = useDeleteProgressPhoto();
  
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [photoType, setPhotoType] = useState<'front' | 'back' | 'side_left' | 'side_right' | 'flexing'>('front');
  const [weight, setWeight] = useState('');
  const [bodyFat, setBodyFat] = useState('');
  const [notes, setNotes] = useState('');
  const [viewingPhoto, setViewingPhoto] = useState<ProgressPhoto | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };
  
  const handleUpload = async () => {
    if (!selectedFile) return;
    
    try {
      await uploadMutation.mutateAsync({
        file: selectedFile,
        photoType,
        weightKg: weight ? parseFloat(weight) : undefined,
        bodyFatPercent: bodyFat ? parseFloat(bodyFat) : undefined,
        notes: notes || undefined,
      });
      
      // Reset form
      setSelectedFile(null);
      setPreviewUrl(null);
      setPhotoType('front');
      setWeight('');
      setBodyFat('');
      setNotes('');
      setUploadDialogOpen(false);
    } catch (error) {
      console.error('Failed to upload photo:', error);
    }
  };
  
  const handleDelete = async (photoId: string) => {
    if (!confirm('Are you sure you want to delete this photo?')) return;
    
    try {
      await deleteMutation.mutateAsync(photoId);
      setViewingPhoto(null);
    } catch (error) {
      console.error('Failed to delete photo:', error);
    }
  };
  
  // Group photos by month
  const photosByMonth = photos?.reduce((acc, photo) => {
    const monthKey = new Date(photo.date).toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long' 
    });
    if (!acc[monthKey]) acc[monthKey] = [];
    acc[monthKey].push(photo);
    return acc;
  }, {} as Record<string, ProgressPhoto[]>) || {};
  
  const latestPhoto = photos?.[0];
  const photoDue = isMonthlyPhotoDue(latestPhoto);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard">
            <Button variant="ghost" size="icon" className="size-8">
              <ChevronLeft className="size-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-semibold">Progress Photos</h1>
            <p className="text-sm text-muted-foreground">Track your transformation monthly</p>
          </div>
        </div>
        
        <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
          <DialogTrigger asChild>
            <Button className={cn("gap-2", photoDue && "animate-pulse")}>
              <Camera className="size-4" />
              Take Photo
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Upload Progress Photo</DialogTitle>
            </DialogHeader>
            
            <div className="space-y-4 py-4">
              {/* File upload area */}
              <div 
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors",
                  "hover:border-primary hover:bg-primary/5",
                  previewUrl && "border-primary"
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileSelect}
                />
                
                {previewUrl ? (
                  <div className="space-y-3">
                    <img 
                      src={previewUrl} 
                      alt="Preview" 
                      className="max-h-48 mx-auto rounded-lg object-contain"
                    />
                    <p className="text-sm text-muted-foreground">Click to change photo</p>
                  </div>
                ) : (
                  <>
                    <Upload className="size-8 mx-auto mb-2 text-muted-foreground" />
                    <p className="font-medium">Click to upload</p>
                    <p className="text-sm text-muted-foreground">JPG, PNG up to 10MB</p>
                  </>
                )}
              </div>
              
              {/* Photo type */}
              <div className="space-y-2">
                <Label>Photo Type</Label>
                <Select value={photoType} onValueChange={(v) => setPhotoType(v as typeof photoType)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PHOTO_TYPES.map(type => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              {/* Optional fields */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label className="text-xs">Weight (kg)</Label>
                  <Input
                    type="number"
                    step="0.1"
                    placeholder="75.5"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Body Fat %</Label>
                  <Input
                    type="number"
                    step="0.1"
                    placeholder="15"
                    value={bodyFat}
                    onChange={(e) => setBodyFat(e.target.value)}
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label className="text-xs">Notes (optional)</Label>
                <Input
                  placeholder="End of bulk phase..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
              
              <Button 
                onClick={handleUpload}
                disabled={!selectedFile || uploadMutation.isPending}
                className="w-full"
              >
                {uploadMutation.isPending && <Loader2 className="size-4 animate-spin mr-2" />}
                Upload Photo
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      
      {/* Photo Due Reminder */}
      {photoDue && (
        <Card className="bg-blue-50 border-blue-200">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-full bg-blue-100">
              <Camera className="size-5 text-blue-600" />
            </div>
            <div className="flex-1">
              <p className="font-medium text-sm">Monthly progress photo due!</p>
              <p className="text-xs text-muted-foreground">
                {latestPhoto 
                  ? `Last photo was ${new Date(latestPhoto.date).toLocaleDateString()}`
                  : "Start tracking your transformation today"
                }
              </p>
            </div>
          </CardContent>
        </Card>
      )}
      
      {/* Loading state */}
      {isLoading && (
        <div className="flex items-center justify-center h-48">
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
        </div>
      )}
      
      {/* Empty state */}
      {!isLoading && (!photos || photos.length === 0) && (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <ImageIcon className="size-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="font-medium mb-2">No Progress Photos Yet</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Take monthly photos to track your transformation
            </p>
            <Button onClick={() => setUploadDialogOpen(true)} className="gap-2">
              <Camera className="size-4" />
              Upload First Photo
            </Button>
          </CardContent>
        </Card>
      )}
      
      {/* Photo Grid by Month */}
      {Object.entries(photosByMonth).map(([month, monthPhotos]) => (
        <div key={month} className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">{month}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {monthPhotos.map(photo => (
              <Card 
                key={photo.id} 
                className="overflow-hidden cursor-pointer hover:ring-2 hover:ring-primary/50 transition-all"
                onClick={() => setViewingPhoto(photo)}
              >
                <div className="aspect-[3/4] bg-muted relative">
                  <img 
                    src={photo.photo_url} 
                    alt={`Progress ${photo.photo_type}`}
                    className="w-full h-full object-cover"
                  />
                  <Badge className="absolute top-2 left-2 text-[10px]">
                    {PHOTO_TYPES.find(t => t.value === photo.photo_type)?.label}
                  </Badge>
                </div>
                <CardContent className="p-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{new Date(photo.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                    {photo.weight_kg && <span>{photo.weight_kg} kg</span>}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ))}
      
      {/* Photo Viewer Dialog */}
      <Dialog open={!!viewingPhoto} onOpenChange={() => setViewingPhoto(null)}>
        <DialogContent className="max-w-2xl">
          {viewingPhoto && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center justify-between">
                  <span>{PHOTO_TYPES.find(t => t.value === viewingPhoto.photo_type)?.label} - {new Date(viewingPhoto.date).toLocaleDateString()}</span>
                </DialogTitle>
              </DialogHeader>
              
              <div className="space-y-4">
                <img 
                  src={viewingPhoto.photo_url} 
                  alt="Progress photo"
                  className="w-full max-h-[60vh] object-contain rounded-lg"
                />
                
                <div className="flex items-center gap-4 text-sm">
                  {viewingPhoto.weight_kg && (
                    <div className="flex items-center gap-1 text-muted-foreground">
                      <Scale className="size-4" />
                      {viewingPhoto.weight_kg} kg
                    </div>
                  )}
                  {viewingPhoto.body_fat_percent && (
                    <div className="flex items-center gap-1 text-muted-foreground">
                      Body Fat: {viewingPhoto.body_fat_percent}%
                    </div>
                  )}
                  <div className="flex items-center gap-1 text-muted-foreground">
                    <Calendar className="size-4" />
                    {new Date(viewingPhoto.date).toLocaleDateString()}
                  </div>
                </div>
                
                {viewingPhoto.notes && (
                  <p className="text-sm text-muted-foreground bg-muted p-3 rounded-lg">
                    {viewingPhoto.notes}
                  </p>
                )}
                
                <div className="flex justify-end">
                  <Button 
                    variant="destructive" 
                    size="sm"
                    onClick={() => handleDelete(viewingPhoto.id)}
                    disabled={deleteMutation.isPending}
                    className="gap-2"
                  >
                    {deleteMutation.isPending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Trash2 className="size-4" />
                    )}
                    Delete
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

