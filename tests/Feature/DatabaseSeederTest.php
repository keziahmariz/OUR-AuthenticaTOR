<?php

use App\Models\AcademicProgram;
use App\Models\SignaturePersonnel;
use App\Models\User;

test('the default seeder loads reference data without creating users', function () {
    $this->seed();

    $this->assertDatabaseEmpty(User::class);
    $this->assertDatabaseHas(AcademicProgram::class, [
        'degree' => 'Bachelor of Science in Biology',
        'specialization' => 'Animal Biology',
    ]);
    $this->assertDatabaseHas(SignaturePersonnel::class, ['slug' => 'abadia']);
});
