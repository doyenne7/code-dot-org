namespace :delayed_jobs do
  desc 'Interactively prune failed delayed jobs by job class'
  task prune_failed: :environment do
    # Extract the ActiveJob class name from the serialized handler payload.
    job_type_sql = "SUBSTRING_INDEX(SUBSTRING_INDEX(handler, 'job_class: ', -1), '\\n', 1)"

    counts_sql = <<~SQL.squish
      SELECT #{job_type_sql} AS job_type, COUNT(*) AS num_jobs
      FROM delayed_jobs
      WHERE failed_at IS NOT NULL
      GROUP BY job_type
      ORDER BY num_jobs DESC
    SQL

    rows = ActiveRecord::Base.connection.exec_query(counts_sql).to_a

    if rows.empty?
      puts 'No failed jobs to prune.'
      next
    end

    puts 'Failed delayed jobs grouped by class:'
    rows.each_with_index do |row, index|
      name = row['job_type'].presence || '(unknown job class)'
      puts format('%3d) %-60s %6d', index + 1, name, row['num_jobs'])
    end

    print 'Enter job class (number or exact name, blank to abort): '
    selection = $stdin.gets&.strip
    if selection.blank?
      puts 'No job class selected. Aborting.'
      next
    end

    selected_row =
      if selection.match?(/^\d+$/)
        idx = selection.to_i
        rows[idx - 1] if idx.positive? && idx <= rows.length
      else
        rows.find {|row| row['job_type'] == selection}
      end

    unless selected_row
      puts "Could not find job class '#{selection}'."
      next
    end

    job_type = selected_row['job_type']
    label = job_type.presence || '(unknown job class)'
    job_count = selected_row['num_jobs']

    puts "About to delete #{job_count} failed job(s) for #{label}."
    print "Type 'yes' to confirm: "
    confirmation = $stdin.gets&.strip
    unless confirmation == 'yes'
      puts 'Confirmation not received. Aborting.'
      next
    end

    failed_jobs = Delayed::Job.where.not(failed_at: nil)
    where_clause =
      if job_type.nil?
        "#{job_type_sql} IS NULL"
      else
        ActiveRecord::Base.send(:sanitize_sql_array, ["#{job_type_sql} = ?", job_type])
      end

    deleted = failed_jobs.where(where_clause).delete_all
    puts "Deleted #{deleted} failed job(s) for #{label}."
  end
end
